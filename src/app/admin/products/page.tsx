"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import { AdminProduct, fetchAdminInventory, updateAdminProduct, deleteAdminProduct, deactivateAdminProduct } from "@/lib/admin-api";
import { useAdmin } from "@/components/admin/AdminShell";
import { Search, Package, Pencil, Trash2, X, RefreshCw, AlertCircle, CheckCircle2 } from "lucide-react";

export default function AdminProductsPage() {
  const { registerRefreshHandler } = useAdmin();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<AdminProduct | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [hasOrderHistory, setHasOrderHistory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncSuccess, setSyncSuccess] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const fetchProducts = useCallback(async (isManual = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setSyncing(true);
    setSyncError(null);
    if (isManual) setSyncSuccess(null);
    try {
      const data = await fetchAdminInventory();
      if (data.success) {
        setProducts(data.products || []);
        const ts = data.syncedAt ? new Date(data.syncedAt).toLocaleTimeString() : new Date().toLocaleTimeString();
        setLastSyncedAt(ts);
        if (isManual) {
          setSyncSuccess(`Synced ${data.products.length} products from Google Sheets at ${ts}`);
        }
      } else {
        setSyncError(data.error || "Failed to sync products from Google Sheets.");
      }
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : "Failed to load products");
    } finally {
      setSyncing(false);
      inFlightRef.current = false;
    }
  }, []);

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setSaving(true);
    setSaveError(null);
    try {
      const res = await updateAdminProduct(editingProduct);
      if (!res.success) {
        setSaveError(res.error || "Failed to save product.");
        return;
      }
      setEditingProduct(null);
      await fetchProducts(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save product");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async () => {
    if (!deletingProduct) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await deleteAdminProduct(deletingProduct.id);
      if (!res.success) {
        setDeleteError(res.error || "Failed to delete product.");
        setHasOrderHistory(Boolean(res.hasOrderHistory));
        return;
      }
      const deletedName = deletingProduct.name;
      setDeletingProduct(null);
      setHasOrderHistory(false);
      await fetchProducts(false);
      setSyncSuccess(`Deleted "${deletedName}" from Google Sheets.`);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete product.");
    } finally {
      setDeleting(false);
    }
  };

  const handleDeactivateProduct = async () => {
    if (!deletingProduct) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await deactivateAdminProduct(deletingProduct.id);
      if (!res.success) {
        setDeleteError(res.error || "Failed to deactivate product.");
        return;
      }
      const deactivatedName = deletingProduct.name;
      setDeletingProduct(null);
      setHasOrderHistory(false);
      await fetchProducts(false);
      setSyncSuccess(`Deactivated "${deactivatedName}" (Active = FALSE) in Google Sheets.`);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to deactivate product.");
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    Promise.resolve().then(() => fetchProducts(false));
    const unregister = registerRefreshHandler(() => fetchProducts(false));
    return () => {
      unregister();
    };
  }, [fetchProducts, registerRefreshHandler]);

  const categories = Array.from(new Set(products.map((p) => p.category))).filter(Boolean);

  const filteredProducts = products.filter((p) => {
    if (selectedCategory !== "all" && p.category !== selectedCategory) return false;
    if (search) {
      const q = search.toLowerCase();
      return p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg font-bold text-[#0C2B1C]">
            Product Catalog ({filteredProducts.length})
          </h2>
          <p className="text-xs text-neutral-500">
            Products & pricing synced with Google Sheets
            {lastSyncedAt ? ` · Last synced: ${lastSyncedAt}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => fetchProducts(true)}
          disabled={syncing}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C2B1C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#143d29] disabled:opacity-50"
        >
          <RefreshCw size={13} className={syncing ? "animate-spin" : ""} />
          {syncing ? "Syncing..." : "Sync Sheet"}
        </button>
      </div>

      {syncError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <AlertCircle size={14} className="shrink-0" />
          <span>{syncError}</span>
        </div>
      )}

      {syncSuccess && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          <CheckCircle2 size={14} className="shrink-0" />
          <span>{syncSuccess}</span>
        </div>
      )}

      {/* Filter toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 rounded-xl border border-[#E8E2D8] bg-white p-3 shadow-2xs">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-2.5 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products by name or ID..."
            className="w-full rounded-lg border border-[#E8E2D8] bg-[#FAF8F5] py-1.5 pl-8 pr-3 text-xs focus:border-[#D4A373] focus:outline-hidden"
          />
        </div>
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="rounded-lg border border-[#E8E2D8] bg-[#FAF8F5] py-1.5 px-3 text-xs text-neutral-700 focus:outline-hidden"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Products Table */}
      <div className="rounded-xl border border-[#E8E2D8] bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF8F5] text-neutral-700 font-semibold border-b border-[#E8E2D8]">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Tier</th>
                <th className="px-4 py-3">Selling Price</th>
                <th className="px-4 py-3">MRP</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E2D8]">
              {filteredProducts.map((p) => (
                <tr key={p.id} className="hover:bg-neutral-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-md border border-neutral-200 bg-neutral-100">
                        {p.image ? (
                          <Image src={p.image} alt={p.name} fill className="object-cover" sizes="40px" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-neutral-400">
                            <Package size={16} />
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="font-bold text-neutral-900">{p.name}</p>
                        <p className="font-mono text-[10px] text-neutral-400">{p.id}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-neutral-600 font-medium">{p.category}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      p.tier === "premium" ? "bg-amber-100 text-amber-900" : "bg-neutral-100 text-neutral-700"
                    }`}>
                      {p.tier || "regular"}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-bold text-neutral-900">₹{p.price}</td>
                  <td className="px-4 py-3 text-neutral-400 line-through">₹{p.mrp}</td>
                  <td className="px-4 py-3">
                    <span className={`font-semibold ${p.stock < 10 ? "text-amber-700" : "text-neutral-800"}`}>
                      {p.stock} units
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                      p.active ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-rose-50 text-rose-800 border border-rose-200"
                    }`}>
                      {p.active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingProduct({ ...p })}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E8E2D8] bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-semibold text-[#0C2B1C] hover:border-[#D4A373] hover:bg-[#F3EFE6] transition-colors"
                      >
                        <Pencil size={12} />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeletingProduct(p);
                          setDeleteError(null);
                          setHasOrderHistory(false);
                        }}
                        title="Delete product"
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/70 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
                      >
                        <Trash2 size={12} />
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E8E2D8] bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E8E2D8] pb-3">
              <div>
                <h3 className="font-serif text-base font-bold text-[#0C2B1C]">Edit Product</h3>
                <p className="font-mono text-[10px] text-neutral-400">{editingProduct.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3 text-xs">
              {saveError && (
                <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-800">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{saveError}</span>
                </div>
              )}
              <div>
                <label className="mb-1 block font-semibold text-neutral-700">Product Name</label>
                <input
                  type="text"
                  required
                  value={editingProduct.name}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  className="w-full rounded-lg border border-[#E8E2D8] bg-[#FAF8F5] px-3 py-2 focus:border-[#D4A373] focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-neutral-700">Category</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.category}
                    onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })}
                    className="w-full rounded-lg border border-[#E8E2D8] bg-[#FAF8F5] px-3 py-2 focus:border-[#D4A373] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-neutral-700">Tier</label>
                  <select
                    value={editingProduct.tier || "regular"}
                    onChange={(e) => setEditingProduct({ ...editingProduct, tier: e.target.value })}
                    className="w-full rounded-lg border border-[#E8E2D8] bg-[#FAF8F5] px-3 py-2 focus:border-[#D4A373] focus:outline-hidden"
                  >
                    <option value="regular">Regular</option>
                    <option value="premium">Premium</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-neutral-700">Selling Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editingProduct.price}
                    onChange={(e) => setEditingProduct({ ...editingProduct, price: Number(e.target.value) })}
                    className="w-full rounded-lg border border-[#E8E2D8] bg-[#FAF8F5] px-3 py-2 focus:border-[#D4A373] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-neutral-700">MRP (₹)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editingProduct.mrp}
                    onChange={(e) => setEditingProduct({ ...editingProduct, mrp: Number(e.target.value) })}
                    className="w-full rounded-lg border border-[#E8E2D8] bg-[#FAF8F5] px-3 py-2 focus:border-[#D4A373] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-neutral-700">Stock</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editingProduct.stock}
                    onChange={(e) => setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })}
                    className="w-full rounded-lg border border-[#E8E2D8] bg-[#FAF8F5] px-3 py-2 focus:border-[#D4A373] focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-[#E8E2D8] bg-[#FAF8F5] px-3 py-2">
                <span className="font-semibold text-neutral-700">Active Status</span>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editingProduct.active}
                    onChange={(e) => setEditingProduct({ ...editingProduct, active: e.target.checked })}
                    className="h-4 w-4 accent-[#0C2B1C]"
                  />
                  <span className="text-neutral-600">{editingProduct.active ? "Active" : "Inactive"}</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="rounded-lg border border-[#E8E2D8] px-4 py-2 font-semibold text-neutral-600 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#0C2B1C] px-4 py-2 font-semibold text-white hover:bg-[#143d29] disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E8E2D8] bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E8E2D8] pb-3">
              <h3 className="font-serif text-base font-bold text-rose-800">Delete Product</h3>
              <button
                type="button"
                onClick={() => setDeletingProduct(null)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mb-4 flex items-center gap-3 rounded-xl border border-[#E8E2D8] bg-[#FAF8F5] p-3">
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-neutral-200 bg-white">
                {deletingProduct.image ? (
                  <Image src={deletingProduct.image} alt={deletingProduct.name} fill className="object-cover" sizes="48px" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-neutral-400">
                    <Package size={18} />
                  </div>
                )}
              </div>
              <div>
                <p className="text-sm font-bold text-neutral-900">{deletingProduct.name}</p>
                <p className="font-mono text-[11px] text-neutral-500">{deletingProduct.id}</p>
              </div>
            </div>

            <p className="mb-4 text-xs text-neutral-700">
              Are you sure you want to delete this product?
            </p>

            {deleteError && (
              <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingProduct(null)}
                className="rounded-lg border border-[#E8E2D8] px-4 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-50"
              >
                Cancel
              </button>
              {hasOrderHistory ? (
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeactivateProduct}
                  className="rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                >
                  {deleting ? "Deactivating..." : "Deactivate Product"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteProduct}
                  className="rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
                >
                  {deleting ? "Deleting..." : "Delete Product"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
