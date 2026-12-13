import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { toSqlParameter, validateEntryPayload } from '@/lib/entry-validation';

const entryColumns: Record<string, string> = {
  store_name: 'store_name',
  store_address: 'store_address',
  store_phone: 'store_phone',
  date_of_purchase: 'date_of_purchase',
  subtotal: 'subtotal',
  gst: 'gst',
  hst: 'hst',
  total: 'total',
  total_discounts: 'total_discounts',
  payment_method: 'payment_method',
  line_items: 'line_items',
  file_name: 'file_name',
  approved: 'approved',
  status: 'status',
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!/^\d+$/.test(id) || Number(id) < 1) {
      return NextResponse.json({ error: 'id must be a positive integer' }, { status: 400 });
    }
    const result = await query('SELECT * FROM public.chrisexp WHERE id = $1', [id]);
    
    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Entry not found' }, { status: 404 });
    }

    return NextResponse.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching entry:', error);
    return NextResponse.json({ error: 'Failed to fetch entry' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!/^\d+$/.test(id) || Number(id) < 1) {
      return NextResponse.json({ error: 'id must be a positive integer' }, { status: 400 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Request body must contain valid JSON' }, { status: 400 });
    }

    const validation = validateEntryPayload(body, { partial: true });
    if (validation.error || !validation.data) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const changes = Object.entries(validation.data).filter(([field]) => field in entryColumns);
    if (changes.length === 0) {
      return NextResponse.json({ error: 'Request must include at least one editable field' }, { status: 400 });
    }

    const assignments = changes.map(([field], index) => `${entryColumns[field]} = $${index + 1}`);
    const values = changes.map(([field, value]) => toSqlParameter(
      field === 'line_items' && value !== null ? JSON.stringify(value) : value
    ));
    values.push(id);

    const result = await query(
      `UPDATE public.chrisexp SET ${assignments.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values
    );

    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Entry not found' }, { status: 404 });
    }

    return NextResponse.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating entry:', error);
    return NextResponse.json({ error: 'Failed to update entry' }, { status: 500 });
  }
}
