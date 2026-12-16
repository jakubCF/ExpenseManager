'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import EntryList from '@/components/EntryList';
import EntryDetail from '@/components/EntryDetail';
import FilterBar from '@/components/FilterBar';
import EntryModal from '@/components/EntryModal';
import type { Entry } from '@/types';

export default function Home() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);
  const [filters, setFilters] = useState({
    store_name: '',
    date_of_purchase: '',
    date_from: '',
    date_to: '',
    approved: '',
    status: '',
  });
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [reloadEntries, setReloadEntries] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    const fetchEntries = async () => {
      try {
        setLoading(true);
        setListError(null);
        const params = new URLSearchParams();
        if (filters.store_name) params.append('store_name', filters.store_name);
        if (filters.date_of_purchase) params.append('date_of_purchase', filters.date_of_purchase);
        if (filters.date_from) params.append('date_from', filters.date_from);
        if (filters.date_to) params.append('date_to', filters.date_to);
        if (filters.status) params.append('status', filters.status);
        else if (filters.approved) params.append('approved', filters.approved);

        const res = await fetch(`/api/entries?${params.toString()}`, { signal: controller.signal });
        if (!res.ok) {
          const payload = await res.json().catch(() => null);
          throw new Error(typeof payload?.error === 'string' ? payload.error : 'Could not load entries');
        }
        const data = await res.json();
        if (!Array.isArray(data)) throw new Error('The server returned an invalid entry list');
        setEntries(data);
        setSelectedEntry(null);
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error('Error fetching entries:', error);
          setListError(error instanceof Error ? error.message : 'Could not load entries');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    fetchEntries();
    return () => controller.abort();
  }, [filters, reloadEntries]);

  const handleSave = async (updatedEntry: Entry) => {
    setMutationError(null);
    try {
      const res = await fetch(`/api/entries/${updatedEntry.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedEntry),
      });

      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        throw new Error(typeof payload?.error === 'string' ? payload.error : 'Could not save entry');
      }
      const saved = await res.json();
      setSelectedEntry(saved);
      setEntries((current) => current.map((e) => (e.id === saved.id ? saved : e)));
    } catch (error) {
      console.error('Error saving entry:', error);
      setMutationError(error instanceof Error ? error.message : 'Could not save entry');
    }
  };

  const handleApprove = async () => {
    if (!selectedEntry) return;
    await handleSave({ ...selectedEntry, status: 'approved', approved: true });
  };

  const handleReject = async () => {
    if (!selectedEntry) return;
    await handleSave({ ...selectedEntry, status: 'rejected', approved: false });
  };

  const handleDelete = async () => {
    if (!selectedEntry) return;
    await handleSave({ ...selectedEntry, status: 'deleted', approved: false });
  };

  const handleCreate = () => {
    setCreateError(null);
    setModalOpen(true);
  };

  const handleModalSave = async (newEntry: Omit<Entry, 'id' | 'created_at'>) => {
    setCreateError(null);
    try {
      const res = await fetch('/api/entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...newEntry, status: newEntry.approved ? 'approved' : 'pending' }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        throw new Error(typeof payload?.error === 'string' ? payload.error : 'Could not create entry');
      }
      const created = await res.json();
      setEntries((current) => [created, ...current]);
      setModalOpen(false);
      setSelectedEntry(created);
    } catch (error) {
      console.error('Error creating entry:', error);
      setCreateError(error instanceof Error ? error.message : 'Could not create entry');
    }
  };

  return (
    <main className="h-screen bg-gray-50 flex flex-col">
      <div className="max-w-full mx-auto p-4 flex-shrink-0">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Expense Manager</h1>
          <div className="flex gap-2">
            <Link
              href="/upload"
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 font-medium"
            >
              Upload bill
            </Link>
            <Link
              href="/stats"
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 font-medium"
            >
              View Statistics
            </Link>
          </div>
        </div>

        <FilterBar filters={filters} setFilters={setFilters} />
        {listError && (
          <div role="alert" className="mt-3 flex items-center justify-between rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <span>Could not load entries: {listError}</span>
            <button
              type="button"
              onClick={() => setReloadEntries((count) => count + 1)}
              className="ml-4 font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}
      </div>

      <div className="max-w-full mx-auto px-4 flex-1 overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-full">
          {/* List */}
          <div className="lg:col-span-1 overflow-y-auto">
            <EntryList
              entries={entries}
              selectedEntry={selectedEntry}
              onSelect={setSelectedEntry}
              loading={loading}
              onCreate={handleCreate}
            />
          </div>

          {/* Detail */}
          {selectedEntry && (
            <div className="lg:col-span-3">
              <EntryDetail
                entry={selectedEntry}
                onSave={handleSave}
                onApprove={handleApprove}
                onReject={handleReject}
                onDelete={handleDelete}
                onEntryChange={setSelectedEntry}
                operationError={mutationError}
              />
            </div>
          )}
        </div>
        <EntryModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          onSave={handleModalSave}
          error={createError}
        />
      </div>
    </main>
  );
}
