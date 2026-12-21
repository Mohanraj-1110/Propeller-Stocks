import {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
  Timestamp,
  writeBatch,
  deleteDoc,
  updateDoc,
  setDoc,
} from "firebase/firestore";
import {
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
} from "firebase/auth";
import { auth, db, getSecondaryAuth } from "../firebase";
import { toJsDate } from "../utils/formatters";

function generateTxCode(prefix = "TX") {
  const timePart = Date.now().toString(36).toUpperCase();
  const randPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${timePart}-${randPart}`;
}

function buildActorFields(user) {
  return {
    performedByUid: user?.uid || "",
    performedByName: user?.displayName || user?.email?.split("@")[0] || "System",
    performedByEmail: user?.email || "",
  };
}

async function withFirestoreWriteTimeout(promise, actionName = "Save operation", timeoutMs = 15000) {
  if (!db) {
    throw new Error("Firestore is not initialized. Check your Firebase configuration.");
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new Error("You are currently offline. Please check your internet connection and try again.");
  }

  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(
        new Error(
          `${actionName} timed out after ${Math.round(
            timeoutMs / 1000
          )}s. Verify your internet connection and ensure Cloud Firestore Database is created with valid rules in Firebase Console.`
        )
      );
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    clearTimeout(timerId);
  }
}

// ==========================================
// STOCK ITEMS CRUD
// ==========================================

export async function createStockItem(data, user) {
  const initialQty = Number(data.currentStock || 0);
  const minLevel = Number(data.minStockLevel || 0);
  const price = data.purchasePrice !== "" && data.purchasePrice !== undefined ? Number(data.purchasePrice) : 0;

  if (!data.name?.trim()) throw new Error("Product name is required.");
  if (!data.sku?.trim()) throw new Error("Product ID / SKU is required.");
  if (Number.isNaN(initialQty) || initialQty < 0) {
    throw new Error("Current stock quantity cannot be negative.");
  }
  if (Number.isNaN(minLevel) || minLevel < 0) {
    throw new Error("Minimum stock level cannot be negative.");
  }

  const itemRef = doc(collection(db, "stockItems"));

  const payload = {
    name: data.name.trim(),
    sku: data.sku.trim().toUpperCase(),
    imageUrl: (data.imageUrl || "").trim(),
    category: (data.category || "General").trim(),
    currentStock: initialQty,
    minStockLevel: minLevel,
    unit: (data.unit || "Pieces").trim(),
    supplierId: data.supplierId || "",
    supplierName: data.supplierName || "",
    purchasePrice: Number.isNaN(price) ? 0 : price,
    description: (data.description || "").trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: user?.uid || "",
  };

  if (initialQty > 0) {
    const batch = writeBatch(db);
    batch.set(itemRef, payload);
    const txRef = doc(collection(db, "stockTransactions"));
    batch.set(txRef, {
      txCode: generateTxCode("IN"),
      stockItemId: itemRef.id,
      productName: payload.name,
      productSku: payload.sku,
      unit: payload.unit,
      type: "IN",
      quantity: initialQty,
      previousStock: 0,
      updatedStock: initialQty,
      unitPrice: payload.purchasePrice,
      totalAmount: payload.purchasePrice * initialQty,
      sellerId: payload.supplierId,
      sellerName: payload.supplierName,
      sellerCompany: "",
      relatedCombinationId: "",
      relatedCombinationName: "",
      reason: "Initial opening stock",
      transactionDate: Timestamp.now(),
      createdAt: serverTimestamp(),
      ...buildActorFields(user),
    });
    await withFirestoreWriteTimeout(batch.commit(), "Adding product");
  } else {
    await withFirestoreWriteTimeout(setDoc(itemRef, payload), "Adding product");
  }

  return itemRef.id;
}

export async function updateStockItem(itemId, data) {
  if (!itemId) throw new Error("Missing stock item ID.");
  if (!data.name?.trim()) throw new Error("Product name is required.");
  if (!data.sku?.trim()) throw new Error("Product ID / SKU is required.");

  const minLevel = Number(data.minStockLevel || 0);
  const price = data.purchasePrice !== "" && data.purchasePrice !== undefined ? Number(data.purchasePrice) : 0;

  if (Number.isNaN(minLevel) || minLevel < 0) {
    throw new Error("Minimum stock level cannot be negative.");
  }

  const itemRef = doc(db, "stockItems", itemId);
  await withFirestoreWriteTimeout(
    updateDoc(itemRef, {
      name: data.name.trim(),
      sku: data.sku.trim().toUpperCase(),
      imageUrl: (data.imageUrl || "").trim(),
      category: (data.category || "General").trim(),
      minStockLevel: minLevel,
      unit: (data.unit || "Pieces").trim(),
      supplierId: data.supplierId || "",
      supplierName: data.supplierName || "",
      purchasePrice: Number.isNaN(price) ? 0 : price,
      description: (data.description || "").trim(),
      updatedAt: serverTimestamp(),
    }),
    "Updating product"
  );
}

export async function deleteStockItem(itemId) {
  if (!itemId) throw new Error("Missing stock item ID.");
  await withFirestoreWriteTimeout(deleteDoc(doc(db, "stockItems", itemId)), "Deleting product");
}

// ==========================================
// TRANSACTIONAL STOCK OPERATIONS
// ==========================================

export async function addIncomingStock({
  stockItemId,
  quantity,
  purchasePrice,
  seller,
  transactionDate,
  notes,
  user,
}) {
  const qty = Number(quantity);
  const unitPrice = purchasePrice !== "" && purchasePrice !== undefined ? Number(purchasePrice) : 0;

  if (!stockItemId) throw new Error("Please select a product.");
  if (Number.isNaN(qty) || qty <= 0) throw new Error("Purchase quantity must be greater than 0.");
  if (Number.isNaN(unitPrice) || unitPrice < 0) throw new Error("Purchase price cannot be negative.");

  const parsedDate = toJsDate(transactionDate) || new Date();

  await withFirestoreWriteTimeout(
    runTransaction(db, async (tx) => {
      const itemRef = doc(db, "stockItems", stockItemId);
      const itemSnap = await tx.get(itemRef);
      if (!itemSnap.exists()) {
        throw new Error("Selected stock item no longer exists.");
      }

      const itemData = itemSnap.data();
      const previousStock = Number(itemData.currentStock || 0);
      const updatedStock = previousStock + qty;

      const itemUpdates = {
        currentStock: updatedStock,
        updatedAt: serverTimestamp(),
      };
      if (unitPrice > 0) {
        itemUpdates.purchasePrice = unitPrice;
      }
      if (seller?.id) {
        itemUpdates.supplierId = seller.id;
        itemUpdates.supplierName = seller.name || seller.companyName || "";
      }

      tx.update(itemRef, itemUpdates);

      const txRef = doc(collection(db, "stockTransactions"));
      tx.set(txRef, {
        txCode: generateTxCode("IN"),
        stockItemId,
        productName: itemData.name,
        productSku: itemData.sku,
        unit: itemData.unit || "Pieces",
        type: "IN",
        quantity: qty,
        previousStock,
        updatedStock,
        unitPrice,
        totalAmount: unitPrice * qty,
        sellerId: seller?.id || "",
        sellerName: seller?.name || "",
        sellerCompany: seller?.companyName || "",
        relatedCombinationId: "",
        relatedCombinationName: "",
        reason: (notes || "").trim() || "Incoming stock purchase",
        transactionDate: Timestamp.fromDate(parsedDate),
        createdAt: serverTimestamp(),
        ...buildActorFields(user),
      });
    }),
    "Incoming stock update"
  );
}

export async function removeOutgoingStock({
  stockItemId,
  quantity,
  operationType = "OUT",
  transactionDate,
  reason,
  relatedCombinationId = "",
  relatedCombinationName = "",
  user,
}) {
  const qty = Number(quantity);
  if (!stockItemId) throw new Error("Please select a product.");
  if (Number.isNaN(qty) || qty <= 0) throw new Error("Removal quantity must be greater than 0.");
  if (!["OUT", "USED"].includes(operationType)) {
    throw new Error("Invalid outgoing operation type.");
  }
  if (!reason?.trim()) throw new Error("Please enter a reason for stock removal.");

  const parsedDate = toJsDate(transactionDate) || new Date();

  await withFirestoreWriteTimeout(
    runTransaction(db, async (tx) => {
      const itemRef = doc(db, "stockItems", stockItemId);
      const itemSnap = await tx.get(itemRef);
      if (!itemSnap.exists()) {
        throw new Error("Selected stock item no longer exists.");
      }

      const itemData = itemSnap.data();
      const previousStock = Number(itemData.currentStock || 0);
      if (previousStock < qty) {
        throw new Error(
          `Insufficient stock for ${itemData.name}. Available: ${previousStock} ${itemData.unit || ""}, requested: ${qty}.`
        );
      }

      const updatedStock = previousStock - qty;
      tx.update(itemRef, {
        currentStock: updatedStock,
        updatedAt: serverTimestamp(),
      });

      const txRef = doc(collection(db, "stockTransactions"));
      tx.set(txRef, {
        txCode: generateTxCode(operationType),
        stockItemId,
        productName: itemData.name,
        productSku: itemData.sku,
        unit: itemData.unit || "Pieces",
        type: operationType,
        quantity: qty,
        previousStock,
        updatedStock,
        unitPrice: Number(itemData.purchasePrice || 0),
        totalAmount: 0,
        sellerId: "",
        sellerName: "",
        sellerCompany: "",
        relatedCombinationId,
        relatedCombinationName,
        reason: reason.trim(),
        transactionDate: Timestamp.fromDate(parsedDate),
        createdAt: serverTimestamp(),
        ...buildActorFields(user),
      });
    }),
    "Stock deduction"
  );
}

export async function adjustStock({
  stockItemId,
  direction,
  quantity,
  transactionDate,
  reason,
  user,
}) {
  const qty = Number(quantity);
  if (!stockItemId) throw new Error("Please select a product.");
  if (!["increase", "decrease"].includes(direction)) {
    throw new Error("Adjustment direction must be increase or decrease.");
  }
  if (Number.isNaN(qty) || qty <= 0) {
    throw new Error("Adjustment quantity must be greater than 0.");
  }
  if (!reason?.trim()) throw new Error("Please enter a reason for stock adjustment.");

  const parsedDate = toJsDate(transactionDate) || new Date();

  await withFirestoreWriteTimeout(
    runTransaction(db, async (tx) => {
      const itemRef = doc(db, "stockItems", stockItemId);
      const itemSnap = await tx.get(itemRef);
      if (!itemSnap.exists()) {
        throw new Error("Selected stock item no longer exists.");
      }

      const itemData = itemSnap.data();
      const previousStock = Number(itemData.currentStock || 0);
      const updatedStock = direction === "increase" ? previousStock + qty : previousStock - qty;

      if (updatedStock < 0) {
        throw new Error(
          `Adjustment would result in negative stock (${updatedStock}). Available stock is ${previousStock}.`
        );
      }

      tx.update(itemRef, {
        currentStock: updatedStock,
        updatedAt: serverTimestamp(),
      });

      const txRef = doc(collection(db, "stockTransactions"));
      tx.set(txRef, {
        txCode: generateTxCode("ADJ"),
        stockItemId,
        productName: itemData.name,
        productSku: itemData.sku,
        unit: itemData.unit || "Pieces",
        type: "ADJUSTMENT",
        adjustmentDirection: direction,
        quantity: qty,
        previousStock,
        updatedStock,
        unitPrice: Number(itemData.purchasePrice || 0),
        totalAmount: 0,
        sellerId: "",
        sellerName: "",
        sellerCompany: "",
        relatedCombinationId: "",
        relatedCombinationName: "",
        reason: reason.trim(),
        transactionDate: Timestamp.fromDate(parsedDate),
        createdAt: serverTimestamp(),
        ...buildActorFields(user),
      });
    }),
    "Stock adjustment"
  );
}

// ==========================================
// PRODUCT COMBINATIONS & ATOMIC ASSEMBLY
// ==========================================

export async function createCombination(data, user) {
  if (!data.name?.trim()) throw new Error("Combination name is required.");
  if (!Array.isArray(data.components) || data.components.length === 0) {
    throw new Error("Add at least one component to this product combination.");
  }

  const normalizedComponents = data.components.map((c) => {
    const qty = Number(c.quantityRequired);
    if (!c.stockItemId) throw new Error("Every component must link to a stock item.");
    if (Number.isNaN(qty) || qty <= 0) {
      throw new Error(`Invalid required quantity for ${c.componentName || "component"}.`);
    }
    return {
      stockItemId: c.stockItemId,
      componentName: c.componentName || "",
      sku: c.sku || "",
      unit: c.unit || "Pieces",
      imageUrl: (c.imageUrl || "").trim(),
      quantityRequired: qty,
    };
  });

  const comboRef = doc(collection(db, "productCombinations"));
  const initialProduced = Math.max(0, Number(data.producedStock || 0));
  await withFirestoreWriteTimeout(
    setDoc(comboRef, {
      name: data.name.trim(),
      sku: (data.sku || "").trim().toUpperCase(),
      category: (data.category || "Finished Product").trim(),
      imageUrl: (data.imageUrl || "").trim(),
      description: (data.description || "").trim(),
      producedStock: Number.isNaN(initialProduced) ? 0 : initialProduced,
      components: normalizedComponents,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: user?.uid || "",
    }),
    "Creating product"
  );

  return comboRef.id;
}

export async function updateCombination(comboId, data) {
  if (!comboId) throw new Error("Missing combination ID.");
  if (!data.name?.trim()) throw new Error("Combination name is required.");
  if (!Array.isArray(data.components) || data.components.length === 0) {
    throw new Error("Add at least one component to this product combination.");
  }

  const normalizedComponents = data.components.map((c) => {
    const qty = Number(c.quantityRequired);
    if (!c.stockItemId) throw new Error("Every component must link to a stock item.");
    if (Number.isNaN(qty) || qty <= 0) {
      throw new Error(`Invalid required quantity for ${c.componentName || "component"}.`);
    }
    return {
      stockItemId: c.stockItemId,
      componentName: c.componentName || "",
      sku: c.sku || "",
      unit: c.unit || "Pieces",
      imageUrl: (c.imageUrl || "").trim(),
      quantityRequired: qty,
    };
  });

  await withFirestoreWriteTimeout(
    updateDoc(doc(db, "productCombinations", comboId), {
      name: data.name.trim(),
      sku: (data.sku || "").trim().toUpperCase(),
      category: (data.category || "Finished Product").trim(),
      imageUrl: (data.imageUrl || "").trim(),
      description: (data.description || "").trim(),
      components: normalizedComponents,
      updatedAt: serverTimestamp(),
    }),
    "Updating product"
  );
}

export async function deleteCombination(comboId) {
  if (!comboId) throw new Error("Missing combination ID.");
  await withFirestoreWriteTimeout(
    deleteDoc(doc(db, "productCombinations", comboId)),
    "Deleting combination"
  );
}

/**
 * Atomically deducts all component quantities for `unitsCount` assemblies
 * of `combination` inside a single Firestore transaction.
 */
export async function assembleCombination({
  combination,
  unitsCount,
  transactionType = "USED",
  addToReadyStock = true,
  transactionDate,
  notes,
  user,
}) {
  const units = Number(unitsCount);
  if (!combination?.id) throw new Error("Invalid product combination.");
  if (Number.isNaN(units) || units <= 0) {
    throw new Error("Quantity of products to assemble/use must be greater than 0.");
  }
  if (!["USED", "OUT"].includes(transactionType)) {
    throw new Error("Invalid transaction type for assembly.");
  }
  if (!combination.components?.length) {
    throw new Error("This product has no components configured.");
  }

  // Aggregate required quantities per unique stockItemId
  const demandByItemId = new Map();
  for (const comp of combination.components) {
    const reqPerUnit = Number(comp.quantityRequired || 0);
    if (reqPerUnit <= 0) continue;
    const prev = demandByItemId.get(comp.stockItemId);
    if (prev) {
      prev.totalNeeded += reqPerUnit * units;
      prev.quantityPerUnit += reqPerUnit;
    } else {
      demandByItemId.set(comp.stockItemId, {
        stockItemId: comp.stockItemId,
        componentName: comp.componentName,
        quantityPerUnit: reqPerUnit,
        totalNeeded: reqPerUnit * units,
      });
    }
  }

  const demands = Array.from(demandByItemId.values());
  if (demands.length === 0) {
    throw new Error("No valid component quantities found for this product.");
  }

  const parsedDate = toJsDate(transactionDate) || new Date();
  const assemblyBatchId = generateTxCode("ASM");

  await withFirestoreWriteTimeout(
    runTransaction(db, async (tx) => {
      const comboRef = doc(db, "productCombinations", combination.id);

      // 1. Read combination + all component stock docs first
      const [comboSnap, ...refsAndSnaps] = await Promise.all([
        tx.get(comboRef),
        ...demands.map(async (d) => {
          const ref = doc(db, "stockItems", d.stockItemId);
          const snap = await tx.get(ref);
          return { demand: d, ref, snap };
        }),
      ]);

      if (!comboSnap.exists()) {
        throw new Error("This product no longer exists.");
      }

      // 2. Verify existence and sufficient stock for every component
      const shortages = [];
      const preparedUpdates = [];

      for (const { demand, ref, snap } of refsAndSnaps) {
        if (!snap.exists()) {
          shortages.push(`${demand.componentName || demand.stockItemId} (missing from stock)`);
          continue;
        }
        const itemData = snap.data();
        const previousStock = Number(itemData.currentStock || 0);
        if (previousStock < demand.totalNeeded) {
          shortages.push(
            `${itemData.name}: need ${demand.totalNeeded}, available ${previousStock} ${itemData.unit || ""}`
          );
        } else {
          preparedUpdates.push({
            ref,
            itemData,
            demand,
            previousStock,
            updatedStock: previousStock - demand.totalNeeded,
          });
        }
      }

      if (shortages.length > 0) {
        throw new Error(`Insufficient stock to produce ${units} × ${combination.name}: ${shortages.join("; ")}`);
      }

      // 3. Apply all component stock deductions and record linked transactions atomically
      for (const entry of preparedUpdates) {
        tx.update(entry.ref, {
          currentStock: entry.updatedStock,
          updatedAt: serverTimestamp(),
        });

        const txRef = doc(collection(db, "stockTransactions"));
        tx.set(txRef, {
          txCode: generateTxCode(transactionType),
          assemblyBatchId,
          stockItemId: entry.demand.stockItemId,
          productName: entry.itemData.name,
          productSku: entry.itemData.sku,
          unit: entry.itemData.unit || "Pieces",
          type: transactionType,
          quantity: entry.demand.totalNeeded,
          previousStock: entry.previousStock,
          updatedStock: entry.updatedStock,
          unitPrice: Number(entry.itemData.purchasePrice || 0),
          totalAmount: 0,
          sellerId: "",
          sellerName: "",
          sellerCompany: "",
          relatedCombinationId: combination.id,
          relatedCombinationName: combination.name,
          unitsAssembled: units,
          reason:
            (notes || "").trim() ||
            `Produced ${units} × ${combination.name} (${entry.demand.quantityPerUnit} per unit)`,
          transactionDate: Timestamp.fromDate(parsedDate),
          createdAt: serverTimestamp(),
          ...buildActorFields(user),
        });
      }

      // 4. Increment ready finished product stock when storing produced units
      if (addToReadyStock) {
        const currentProduced = Number(comboSnap.data()?.producedStock || 0);
        tx.update(comboRef, {
          producedStock: currentProduced + units,
          updatedAt: serverTimestamp(),
        });
      }
    }),
    "Product production"
  );

  return assemblyBatchId;
}

export async function dispatchFinishedProduct({
  combination,
  unitsCount,
  transactionDate,
  notes,
  user,
}) {
  const units = Number(unitsCount);
  if (!combination?.id) throw new Error("Invalid product.");
  if (Number.isNaN(units) || units <= 0) {
    throw new Error("Dispatch quantity must be greater than 0.");
  }

  const parsedDate = toJsDate(transactionDate) || new Date();

  await withFirestoreWriteTimeout(
    runTransaction(db, async (tx) => {
      const comboRef = doc(db, "productCombinations", combination.id);
      const comboSnap = await tx.get(comboRef);
      if (!comboSnap.exists()) {
        throw new Error("Selected product no longer exists.");
      }

      const data = comboSnap.data();
      const previousProduced = Number(data.producedStock || 0);
      if (previousProduced < units) {
        throw new Error(
          `Insufficient ready stock for ${data.name}. Available: ${previousProduced}, requested: ${units}.`
        );
      }

      const updatedProduced = previousProduced - units;
      tx.update(comboRef, {
        producedStock: updatedProduced,
        updatedAt: serverTimestamp(),
      });

      const txRef = doc(collection(db, "stockTransactions"));
      tx.set(txRef, {
        txCode: generateTxCode("OUT"),
        stockItemId: "",
        isFinishedProductDispatch: true,
        productName: `${data.name} (Finished Product)`,
        productSku: data.sku || "FINISHED",
        unit: "Units",
        type: "OUT",
        quantity: units,
        previousStock: previousProduced,
        updatedStock: updatedProduced,
        unitPrice: 0,
        totalAmount: 0,
        sellerId: "",
        sellerName: "",
        sellerCompany: "",
        relatedCombinationId: combination.id,
        relatedCombinationName: data.name,
        unitsAssembled: units,
        reason: (notes || "").trim() || `Dispatched ${units} × ${data.name} from ready stock`,
        transactionDate: Timestamp.fromDate(parsedDate),
        createdAt: serverTimestamp(),
        ...buildActorFields(user),
      });
    }),
    "Dispatching finished product"
  );
}

// ==========================================
// SELLERS / SUPPLIERS CRUD
// ==========================================

export async function createSeller(data, user) {
  if (!data.name?.trim()) throw new Error("Seller name is required.");
  if (!data.contactNumber?.trim()) throw new Error("Contact number is required.");

  const sellerRef = doc(collection(db, "sellers"));
  await withFirestoreWriteTimeout(
    setDoc(sellerRef, {
      name: data.name.trim(),
      companyName: (data.companyName || "").trim(),
      contactNumber: data.contactNumber.trim(),
      email: (data.email || "").trim(),
      address: (data.address || "").trim(),
      gstNumber: (data.gstNumber || "").trim().toUpperCase(),
      notes: (data.notes || "").trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: user?.uid || "",
    }),
    "Adding seller"
  );

  return sellerRef.id;
}

export async function updateSeller(sellerId, data) {
  if (!sellerId) throw new Error("Missing seller ID.");
  if (!data.name?.trim()) throw new Error("Seller name is required.");
  if (!data.contactNumber?.trim()) throw new Error("Contact number is required.");

  await withFirestoreWriteTimeout(
    updateDoc(doc(db, "sellers", sellerId), {
      name: data.name.trim(),
      companyName: (data.companyName || "").trim(),
      contactNumber: data.contactNumber.trim(),
      email: (data.email || "").trim(),
      address: (data.address || "").trim(),
      gstNumber: (data.gstNumber || "").trim().toUpperCase(),
      notes: (data.notes || "").trim(),
      updatedAt: serverTimestamp(),
    }),
    "Updating seller"
  );
}

export async function deleteSeller(sellerId) {
  if (!sellerId) throw new Error("Missing seller ID.");
  await withFirestoreWriteTimeout(deleteDoc(doc(db, "sellers", sellerId)), "Deleting seller");
}

// ==========================================
// SETTINGS & USER ROLES
// ==========================================

export async function createTeamUserAccount({
  displayName,
  email,
  password,
  role = "staff",
  adminUser,
}) {
  if (adminUser?.role !== "admin") {
    throw new Error("Only Admins can create team accounts.");
  }
  if (!auth?.currentUser) {
    throw new Error("Your Admin session is not active. Please sign out and sign in again.");
  }
  if (!displayName?.trim()) throw new Error("Full name is required.");
  if (!email?.trim()) throw new Error("Email address is required.");
  if (!password || password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }
  if (!["admin", "staff"].includes(role)) {
    throw new Error("Invalid account role.");
  }

  const secondaryAuth = getSecondaryAuth();
  const cleanName = displayName.trim();
  const cleanEmail = email.trim();

  const cred = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, password);
  try {
    await updateProfile(cred.user, { displayName: cleanName });
    await withFirestoreWriteTimeout(
      setDoc(doc(db, "users", cred.user.uid), {
        uid: cred.user.uid,
        email: cred.user.email || cleanEmail,
        displayName: cleanName,
        role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: adminUser?.uid || "",
      }),
      "Creating user account"
    );
  } catch (err) {
    // Roll back the Auth user if writing the Firestore profile fails (e.g. rules not published)
    await cred.user.delete().catch(() => {});
    if (err?.code === "permission-denied") {
      throw new Error(
        "Firestore rejected creating the user profile (permission-denied). In Firebase Console -> Firestore Database -> Rules, ensure /users/{userId} has 'allow create: if isAdmin();' and click Publish."
      );
    }
    throw err;
  } finally {
    await firebaseSignOut(secondaryAuth).catch(() => {});
  }

  return cred.user.uid;
}

export async function updateUserRole(targetUid, role) {
  if (!targetUid) throw new Error("Missing user ID.");
  if (!["admin", "staff"].includes(role)) throw new Error("Invalid role.");
  await withFirestoreWriteTimeout(
    updateDoc(doc(db, "users", targetUid), {
      role,
      updatedAt: serverTimestamp(),
    }),
    "Updating user role"
  );
}

export async function deleteUserProfile(targetUid, adminUser) {
  if (adminUser?.role !== "admin") {
    throw new Error("Only Admins can delete user profiles.");
  }
  if (!targetUid) throw new Error("Missing user ID.");
  if (targetUid === adminUser?.uid) {
    throw new Error("You cannot delete your own active Admin profile.");
  }
  await withFirestoreWriteTimeout(
    deleteDoc(doc(db, "users", targetUid)),
    "Deleting user profile"
  );
}

export async function updateAppSettings(settings) {
  await withFirestoreWriteTimeout(
    setDoc(
      doc(db, "appSettings", "general"),
      {
        companyName: (settings.companyName || "Propeller Stock & Product Management").trim(),
        defaultMinStockLevel: Number(settings.defaultMinStockLevel || 10),
        currencySymbol: (settings.currencySymbol || "₹").trim(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ),
    "Saving settings"
  );
}

// ==========================================
// STARTER DATA INITIALIZER (REAL FIRESTORE WRITES)
// ==========================================

export async function seedStarterInventory(user) {
  const batch = writeBatch(db);

  // Sellers
  const seller1Ref = doc(collection(db, "sellers"));
  const seller2Ref = doc(collection(db, "sellers"));

  batch.set(seller1Ref, {
    name: "Rajesh Sharma",
    companyName: "Precision Fasteners Pvt. Ltd.",
    contactNumber: "+91 98765 43210",
    email: "sales@precisionfasteners.in",
    address: "Plot 42, Industrial Area Phase II, Pune, MH",
    gstNumber: "27AABCP1234F1Z5",
    notes: "Primary supplier for industrial screws, nuts, bolts, and washers.",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: user?.uid || "",
  });

  batch.set(seller2Ref, {
    name: "Anand Patel",
    companyName: "AeroDrive Components Co.",
    contactNumber: "+91 98201 11223",
    email: "orders@aerodrive.co.in",
    address: "GIDC Estate, Sector 8, Ahmedabad, GJ",
    gstNumber: "24AAACA5678K1Z2",
    notes: "Supplies motor housings, copper windings, bearings, and propeller hubs.",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: user?.uid || "",
  });

  // Stock Items
  const starterItems = [
    {
      name: "M6 Stainless Steel Screw",
      sku: "SCR-M6-SS",
      imageUrl: "https://images.unsplash.com/photo-1586864387967-d02ef85d93e8?auto=format&fit=crop&w=300&q=80",
      category: "Fasteners",
      currentStock: 240,
      minStockLevel: 50,
      unit: "Pieces",
      supplierId: seller1Ref.id,
      supplierName: "Rajesh Sharma",
      purchasePrice: 4.5,
      description: "High-tensile M6 stainless steel hex socket screw for propeller and motor mounting.",
    },
    {
      name: "M6 Lock Nut",
      sku: "NUT-M6-LK",
      imageUrl: "https://images.unsplash.com/photo-1530124566582-a618bc2615dc?auto=format&fit=crop&w=300&q=80",
      category: "Fasteners",
      currentStock: 180,
      minStockLevel: 40,
      unit: "Pieces",
      supplierId: seller1Ref.id,
      supplierName: "Rajesh Sharma",
      purchasePrice: 3.0,
      description: "Nylon-insert vibration-resistant M6 lock nut.",
    },
    {
      name: "M8 Heavy Hex Bolt",
      sku: "BLT-M8-HX",
      imageUrl: "https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=300&q=80",
      category: "Fasteners",
      currentStock: 120,
      minStockLevel: 30,
      unit: "Pieces",
      supplierId: seller1Ref.id,
      supplierName: "Rajesh Sharma",
      purchasePrice: 12.0,
      description: "Alloy steel M8 hex bolt for chassis and motor frame fastening.",
    },
    {
      name: "Flat Steel Washer",
      sku: "WSH-FL-08",
      imageUrl: "https://images.unsplash.com/photo-1572981779307-38b8cabb2407?auto=format&fit=crop&w=300&q=80",
      category: "Fasteners",
      currentStock: 320,
      minStockLevel: 80,
      unit: "Pieces",
      supplierId: seller1Ref.id,
      supplierName: "Rajesh Sharma",
      purchasePrice: 1.5,
      description: "Zinc-coated load-distributing flat washer.",
    },
    {
      name: "Brushless Stator Core",
      sku: "MTR-STR-01",
      imageUrl: "https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=300&q=80",
      category: "Motor Parts",
      currentStock: 18,
      minStockLevel: 20,
      unit: "Pieces",
      supplierId: seller2Ref.id,
      supplierName: "Anand Patel",
      purchasePrice: 450.0,
      description: "Pre-wound copper stator assembly for Motor Mater units.",
    },
    {
      name: "Control Relay Module",
      sku: "ELC-RLY-02",
      imageUrl: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=300&q=80",
      category: "Electronics",
      currentStock: 35,
      minStockLevel: 10,
      unit: "Pieces",
      supplierId: seller2Ref.id,
      supplierName: "Anand Patel",
      purchasePrice: 280.0,
      description: "Automated switching controller board for Automater assemblies.",
    },
  ];

  const createdRefs = [];
  for (const item of starterItems) {
    const itemRef = doc(collection(db, "stockItems"));
    createdRefs.push({ ref: itemRef, item });

    batch.set(itemRef, {
      ...item,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: user?.uid || "",
    });

    const txRef = doc(collection(db, "stockTransactions"));
    batch.set(txRef, {
      txCode: generateTxCode("IN"),
      stockItemId: itemRef.id,
      productName: item.name,
      productSku: item.sku,
      unit: item.unit,
      type: "IN",
      quantity: item.currentStock,
      previousStock: 0,
      updatedStock: item.currentStock,
      unitPrice: item.purchasePrice,
      totalAmount: item.purchasePrice * item.currentStock,
      sellerId: item.supplierId,
      sellerName: item.supplierName,
      sellerCompany:
        item.supplierId === seller1Ref.id
          ? "Precision Fasteners Pvt. Ltd."
          : "AeroDrive Components Co.",
      relatedCombinationId: "",
      relatedCombinationName: "",
      reason: "Starter inventory batch",
      transactionDate: Timestamp.now(),
      createdAt: serverTimestamp(),
      ...buildActorFields(user),
    });
  }

  const [screw, nut, bolt, washer, stator, relay] = createdRefs;

  // Product Combinations: Automater & Motor Mater
  const automaterRef = doc(collection(db, "productCombinations"));
  batch.set(automaterRef, {
    name: "Automater",
    category: "Core Product",
    imageUrl: "https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=400&q=80",
    description: "Automated propeller control unit combining fasteners and electronic relay module.",
    components: [
      {
        stockItemId: screw.ref.id,
        componentName: screw.item.name,
        sku: screw.item.sku,
        unit: screw.item.unit,
        imageUrl: screw.item.imageUrl,
        quantityRequired: 4,
      },
      {
        stockItemId: nut.ref.id,
        componentName: nut.item.name,
        sku: nut.item.sku,
        unit: nut.item.unit,
        imageUrl: nut.item.imageUrl,
        quantityRequired: 2,
      },
      {
        stockItemId: washer.ref.id,
        componentName: washer.item.name,
        sku: washer.item.sku,
        unit: washer.item.unit,
        imageUrl: washer.item.imageUrl,
        quantityRequired: 4,
      },
      {
        stockItemId: relay.ref.id,
        componentName: relay.item.name,
        sku: relay.item.sku,
        unit: relay.item.unit,
        imageUrl: relay.item.imageUrl,
        quantityRequired: 1,
      },
    ],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: user?.uid || "",
  });

  const motorMaterRef = doc(collection(db, "productCombinations"));
  batch.set(motorMaterRef, {
    name: "Motor Mater",
    category: "Core Product",
    imageUrl: "https://images.unsplash.com/photo-1565043666747-69f6646db940?auto=format&fit=crop&w=400&q=80",
    description: "Heavy-duty propulsion motor assembly with stator core and reinforced fastener kit.",
    components: [
      {
        stockItemId: screw.ref.id,
        componentName: screw.item.name,
        sku: screw.item.sku,
        unit: screw.item.unit,
        imageUrl: screw.item.imageUrl,
        quantityRequired: 6,
      },
      {
        stockItemId: nut.ref.id,
        componentName: nut.item.name,
        sku: nut.item.sku,
        unit: nut.item.unit,
        imageUrl: nut.item.imageUrl,
        quantityRequired: 4,
      },
      {
        stockItemId: bolt.ref.id,
        componentName: bolt.item.name,
        sku: bolt.item.sku,
        unit: bolt.item.unit,
        imageUrl: bolt.item.imageUrl,
        quantityRequired: 2,
      },
      {
        stockItemId: washer.ref.id,
        componentName: washer.item.name,
        sku: washer.item.sku,
        unit: washer.item.unit,
        imageUrl: washer.item.imageUrl,
        quantityRequired: 6,
      },
      {
        stockItemId: stator.ref.id,
        componentName: stator.item.name,
        sku: stator.item.sku,
        unit: stator.item.unit,
        imageUrl: stator.item.imageUrl,
        quantityRequired: 1,
      },
    ],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: user?.uid || "",
  });

  await withFirestoreWriteTimeout(batch.commit(), "Initializing starter inventory", 20000);
}
