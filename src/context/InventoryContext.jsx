import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { collection, doc, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "./AuthContext";

const InventoryContext = createContext(null);

const DEFAULT_SETTINGS = {
  companyName: "Propeller Stock & Product Management",
  defaultMinStockLevel: 10,
  currencySymbol: "₹",
};

export function InventoryProvider({ children }) {
  const { user } = useAuth();
  const [stockItems, setStockItems] = useState([]);
  const [combinations, setCombinations] = useState([]);
  const [sellers, setSellers] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [teamUsers, setTeamUsers] = useState([]);
  const [appSettings, setAppSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!user || !db) return;

    const safetyTimer = setTimeout(() => {
      if (!readyFlags.items || !readyFlags.combos || !readyFlags.sellers || !readyFlags.tx) {
        setError(
          "Could not connect to Cloud Firestore. Ensure Cloud Firestore Database is created in Firebase Console (stock-b0616) and your internet connection is active."
        );
      }
      setLoading(false);
    }, 8000);

    const readyFlags = {
      items: false,
      combos: false,
      sellers: false,
      tx: false,
    };

    const checkAllReady = () => {
      if (readyFlags.items && readyFlags.combos && readyFlags.sellers && readyFlags.tx) {
        clearTimeout(safetyTimer);
        setLoading(false);
      }
    };

    const handleSnapshotError = (err) => {
      clearTimeout(safetyTimer);
      setError(err?.message || "Failed to sync Firestore data. Check your permissions or network.");
      setLoading(false);
    };

    const unsubItems = onSnapshot(
      query(collection(db, "stockItems"), orderBy("name", "asc")),
      (snap) => {
        setStockItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        readyFlags.items = true;
        checkAllReady();
      },
      handleSnapshotError
    );

    const unsubCombos = onSnapshot(
      query(collection(db, "productCombinations"), orderBy("name", "asc")),
      (snap) => {
        setCombinations(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        readyFlags.combos = true;
        checkAllReady();
      },
      handleSnapshotError
    );

    const unsubSellers = onSnapshot(
      query(collection(db, "sellers"), orderBy("name", "asc")),
      (snap) => {
        setSellers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        readyFlags.sellers = true;
        checkAllReady();
      },
      handleSnapshotError
    );

    const unsubTx = onSnapshot(
      query(collection(db, "stockTransactions"), orderBy("transactionDate", "desc")),
      (snap) => {
        setTransactions(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        readyFlags.tx = true;
        checkAllReady();
      },
      handleSnapshotError
    );

    const unsubUsers = onSnapshot(
      collection(db, "users"),
      (snap) => {
        setTeamUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      () => {}
    );

    const unsubSettings = onSnapshot(
      doc(db, "appSettings", "general"),
      (snap) => {
        if (snap.exists()) {
          setAppSettings({ ...DEFAULT_SETTINGS, ...snap.data() });
        } else {
          setAppSettings(DEFAULT_SETTINGS);
        }
      },
      () => {}
    );

    return () => {
      clearTimeout(safetyTimer);
      unsubItems();
      unsubCombos();
      unsubSellers();
      unsubTx();
      unsubUsers();
      unsubSettings();
    };
  }, [user]);

  const stockItemMap = useMemo(() => {
    const map = new Map();
    for (const item of stockItems) map.set(item.id, item);
    return map;
  }, [stockItems]);

  const sellerMap = useMemo(() => {
    const map = new Map();
    for (const seller of sellers) map.set(seller.id, seller);
    return map;
  }, [sellers]);

  const lowStockItems = useMemo(
    () =>
      stockItems.filter(
        (item) => Number(item.currentStock || 0) <= Number(item.minStockLevel || 0)
      ),
    [stockItems]
  );

  const categories = useMemo(() => {
    const set = new Set(stockItems.map((i) => i.category).filter(Boolean));
    return Array.from(set).sort();
  }, [stockItems]);

  return (
    <InventoryContext.Provider
      value={{
        stockItems,
        combinations,
        sellers,
        transactions,
        teamUsers,
        appSettings,
        stockItemMap,
        sellerMap,
        lowStockItems,
        categories,
        loading,
        error,
      }}
    >
      {children}
    </InventoryContext.Provider>
  );
}

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx) throw new Error("useInventory must be used within InventoryProvider");
  return ctx;
}
