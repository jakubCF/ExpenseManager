import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { entryStatuses, toSqlParameter, validateEntryPayload } from '@/lib/entry-validation';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const storeName = searchParams.get('store_name');
    const dateOfPurchase = searchParams.get('date_of_purchase');
    const dateFrom = searchParams.get('date_from');
    const dateTo = searchParams.get('date_to');
    const approved = searchParams.get('approved');
    const status = searchParams.get('status');

    if (status && !entryStatuses.includes(status as (typeof entryStatuses)[number])) {
      return NextResponse.json({ error: `status must be one of: ${entryStatuses.join(', ')}` }, { status: 400 });
    }
    if (approved !== null && approved !== 'true' && approved !== 'false') {
      return NextResponse.json({ error: 'approved must be true or false' }, { status: 400 });
    }

    let sql = 'SELECT * FROM public.chrisexp WHERE 1=1';
    const params: (string | boolean)[] = [];
    let paramIndex = 1;

    if (storeName) {
      sql += ` AND store_name ILIKE $${paramIndex}`;
      params.push(`%${storeName}%`);
      paramIndex++;
    }

    if (dateOfPurchase) {
      sql += ` AND date_of_purchase = $${paramIndex}`;
      params.push(dateOfPurchase);
      paramIndex++;
    }

    if (dateFrom && dateTo) {
      sql += ` AND date_of_purchase >= $${paramIndex} AND date_of_purchase <= $${paramIndex + 1}`;
      params.push(dateFrom, dateTo);
      paramIndex += 2;
    }

    // Handle status filter
    if (status) {
      sql += ` AND COALESCE(status, CASE WHEN approved = true THEN 'approved' ELSE 'pending' END) = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    } else if (approved !== null && approved !== undefined) {
      // Legacy support for approved filter
      sql += ` AND approved = $${paramIndex}`;
      params.push(approved === 'true');
      paramIndex++;
    }

    sql += ' ORDER BY date_of_purchase DESC, id DESC';

    const result = await query(sql, params);
    return NextResponse.json(result.rows);
  } catch (error) {
    console.error('Error fetching entries:', error);
    return NextResponse.json({ error: 'Failed to fetch entries' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Request body must contain valid JSON' }, { status: 400 });
    }

    const validation = validateEntryPayload(body);
    if (validation.error || !validation.data) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    const {
      store_name,
      store_address,
      store_phone,
      date_of_purchase,
      subtotal,
      gst,
      hst,
      total,
      total_discounts,
      payment_method,
      line_items,
      file_name,
      approved,
      status,
    } = validation.data;

    const result = await query(
      `INSERT INTO public.chrisexp (
        store_name, store_address, store_phone, date_of_purchase, subtotal,
        gst, hst, total, total_discounts, payment_method, line_items, file_name, approved, status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [
        toSqlParameter(store_name),
        toSqlParameter(store_address),
        toSqlParameter(store_phone),
        toSqlParameter(date_of_purchase),
        toSqlParameter(subtotal),
        toSqlParameter(gst),
        toSqlParameter(hst),
        toSqlParameter(total),
        toSqlParameter(total_discounts),
        toSqlParameter(payment_method),
        toSqlParameter(line_items === null ? null : JSON.stringify(line_items)),
        toSqlParameter(file_name),
        toSqlParameter(approved),
        toSqlParameter(status),
      ]
    );

    return NextResponse.json(result.rows[0], { status: 201 });
  } catch (error) {
    console.error('Error creating entry:', error);
    return NextResponse.json({ error: 'Failed to create entry' }, { status: 500 });
  }
}
