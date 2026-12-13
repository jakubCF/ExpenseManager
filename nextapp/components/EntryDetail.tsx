'use client';

import { useState, useEffect } from 'react';
import { Entry, LineItem, EntryStatus } from '@/types';
import LineItemsEditor from './LineItemsEditor';
import ReceiptImage from './ReceiptImage';

interface EntryDetailProps {
  entry: Entry;
  onSave: (entry: Entry) => Promise<void>;
  onApprove: () => Promise<void>;
  onReject: () => Promise<void>;
  onDelete: () => Promise<void>;
  onEntryChange: (entry: Entry) => void;
  operationError?: string | null;
}

export default function EntryDetail({
  entry,
  onSave,
  onApprove,
  onReject,
  onDelete,
  onEntryChange,
  operationError,
}: EntryDetailProps) {
  const [imageData, setImageData] = useState<{ fileName: string; url: string } | null>(null);
  const [imageRequestInProgress, setImageRequestInProgress] = useState(false);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [localEntry, setLocalEntry] = useState(entry);

  // Fetch S3 image URL
  useEffect(() => {
    let cancelled = false;

    const fetchImageUrl = async () => {
      if (!entry.file_name) {
        setImageRequestInProgress(false);
        return;
      }

      setImageRequestInProgress(true);
      try {
        const params = new URLSearchParams({ file_name: entry.file_name });
        const res = await fetch(`/api/image-url?${params.toString()}`);
        if (!res.ok) throw new Error('Failed to fetch receipt image URL');
        const data = await res.json();
        if (typeof data.url !== 'string') throw new Error('Receipt image URL is missing');
        if (!cancelled) setImageData({ fileName: entry.file_name, url: data.url });
      } catch (error) {
        if (!cancelled) console.error('Error fetching image:', error);
      } finally {
        if (!cancelled) setImageRequestInProgress(false);
      }
    };

    fetchImageUrl();
    return () => {
      cancelled = true;
    };
  }, [entry.file_name]);

  // Update local entry when prop changes
  useEffect(() => {
    // Normalize line_items to always be an array
    const normalized = { ...entry };
    if (normalized.line_items && !Array.isArray(normalized.line_items)) {
      normalized.line_items = ((normalized.line_items as { data: LineItem[] }).data) || [];
    }
    setLocalEntry(normalized);
  }, [entry]);

  const handleChange = (field: string, value: string | number | boolean | object) => {
    let finalValue = value;
    // If updating line_items, wrap in data object if needed
    if (field === 'line_items' && Array.isArray(value)) {
      finalValue = { data: value };
    }
    const updated = { ...localEntry, [field]: finalValue };
    setLocalEntry(updated);
    onEntryChange(updated);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(localEntry);
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async () => {
    setApproving(true);
    try {
      await onApprove();
    } finally {
      setApproving(false);
    }
  };

  const handleReject = async () => {
    setRejecting(true);
    try {
      await onReject();
    } finally {
      setRejecting(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await onDelete();
    } finally {
      setDeleting(false);
    }
  };

  const isTotalValid = () => {
    const subtotal = parseFloat(String(localEntry.subtotal ?? 0));
    const gst = parseFloat(String(localEntry.gst ?? 0));
    const hst = parseFloat(String(localEntry.hst ?? 0));
    const total = parseFloat(String(localEntry.total ?? 0));
    const calculated = parseFloat((subtotal + gst + hst).toFixed(2));
    const totalRounded = parseFloat(total.toFixed(2));
    return calculated === totalRounded;
  };

  const getStatusColor = (status?: EntryStatus) => {
    switch (status) {
      case 'approved':
        return 'bg-green-100 text-green-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      case 'deleted':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-yellow-100 text-yellow-800';
    }
  };

  const currentStatus = localEntry.status || (localEntry.approved ? 'approved' : 'pending');
  const imageUrl = imageData?.fileName === entry.file_name ? imageData.url : '';
  const imageLoading = Boolean(entry.file_name) && (!imageUrl || imageRequestInProgress);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-screen">
      {/* Details */}
      <div className="lg:col-span-1 bg-white rounded-lg shadow p-6 overflow-y-auto max-h-[calc(100vh-250px)]">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Entry Details</h2>
          <span className={`px-3 py-1 rounded-full text-sm font-medium capitalize ${getStatusColor(currentStatus as EntryStatus)}`}>
            {currentStatus}
          </span>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Store Name
            </label>
            <input
              type="text"
              value={localEntry.store_name || ''}
              onChange={(e) => handleChange('store_name', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Store Address
            </label>
            <input
              type="text"
              value={localEntry.store_address || ''}
              onChange={(e) => handleChange('store_address', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Store Phone
            </label>
            <input
              type="text"
              value={localEntry.store_phone || ''}
              onChange={(e) => handleChange('store_phone', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Date of Purchase
            </label>
            <input
              type="date"
              value={localEntry.date_of_purchase ? new Date(localEntry.date_of_purchase).toISOString().split('T')[0] : ''}
              onChange={(e) => handleChange('date_of_purchase', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Subtotal
              </label>
              <input
                type="number"
                step="0.01"
                value={localEntry.subtotal ?? 0}
                onChange={(e) => handleChange('subtotal', Number(e.target.value || 0))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                GST
              </label>
              <input
                type="number"
                step="0.01"
                value={localEntry.gst ?? 0}
                onChange={(e) => handleChange('gst', Number(e.target.value || 0))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                HST
              </label>
              <input
                type="number"
                step="0.01"
                value={localEntry.hst ?? 0}
                onChange={(e) => handleChange('hst', Number(e.target.value || 0))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Total Discounts
              </label>
              <input
                type="number"
                step="0.01"
                value={localEntry.total_discounts ?? 0}
                onChange={(e) => handleChange('total_discounts', Number(e.target.value || 0))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Total
            </label>
            <input
              type="number"
              step="0.01"
              value={localEntry.total ?? 0}
              onChange={(e) => handleChange('total', Number(e.target.value || 0))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Payment Method
            </label>
            <input
              type="text"
              value={localEntry.payment_method || ''}
              onChange={(e) => handleChange('payment_method', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="flex flex-col gap-2 py-4 border-t">
            {operationError && (
              <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {operationError}
              </p>
            )}
            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 font-medium"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
            <button
              onClick={handleApprove}
              disabled={approving || currentStatus === 'approved' || !isTotalValid()}
              className="w-full px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 font-medium"
            >
              {approving ? 'Approving...' : 'Approve'}
            </button>
            <button
              onClick={handleReject}
              disabled={rejecting || currentStatus === 'rejected'}
              className="w-full px-4 py-2 bg-orange-600 text-white rounded-md hover:bg-orange-700 disabled:opacity-50 font-medium"
            >
              {rejecting ? 'Rejecting...' : 'Reject'}
            </button>
            <button
              onClick={handleDelete}
              disabled={deleting || currentStatus === 'deleted'}
              className="w-full px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50 font-medium"
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>

          <div className="border-t pt-4">
            <h3 className="text-lg font-semibold mb-4 text-gray-900">Line Items</h3>
            <LineItemsEditor
              lineItems={Array.isArray(localEntry.line_items) ? localEntry.line_items : []}
              onChange={(items) => handleChange('line_items', items)}
            />
          </div>
        </div>
      </div>

      {/* Image */}
      <div className="lg:col-span-2 bg-white rounded-lg shadow p-6 flex flex-col items-center justify-center sticky top-0 h-[calc(100vh-250px)] overflow-hidden">
        {imageLoading ? (
          <div role="status" className="flex flex-col items-center gap-3 text-gray-600">
            <span className="h-10 w-10 animate-spin rounded-full border-4 border-gray-300 border-t-blue-600" />
            <span>Loading receipt...</span>
          </div>
        ) : imageUrl ? (
          <ReceiptImage key={entry.file_name} src={imageUrl} />
        ) : (
          <div className="text-center text-gray-500">
            <p className="mb-2">No image available</p>
            <p className="text-sm">{entry.file_name || 'No file name'}</p>
          </div>
        )}
      </div>
    </div>
  );
}
