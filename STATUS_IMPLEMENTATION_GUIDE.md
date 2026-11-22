# Status Implementation Guide

## Architecture Overview

The status feature implements a 4-state workflow for expense entries:
- **pending**: Initial state for new or unreviewed entries
- **approved**: Entry has been reviewed and accepted
- **rejected**: Entry has been reviewed and declined
- **deleted**: Entry has been marked as deleted

## State Transitions

```
                    ┌──────────────┐
                    │   PENDING    │ ◄─── Default for new entries
                    └──────┬───────┘
                           │
            ┌──────────────┼──────────────┐
            │              │              │
            ▼              ▼              ▼
        APPROVED       REJECTED        DELETED
         (Green)      (Orange)         (Gray)
```

## Key Design Decisions

### 1. Backward Compatibility
- **Why**: Existing database and code expected an `approved` boolean
- **Solution**: 
  - Kept the `approved` column in database
  - Added `status` column with smart mapping
  - API responses include both fields
  - Frontend uses status, falls back to approved if needed
  - SQL queries use `COALESCE()` to handle null status values

### 2. Database Approach
- **Why**: Flexibility and future extensibility
- **Solution**: 
  - VARCHAR(20) instead of ENUM for easier schema evolution
  - CHECK constraint ensures data integrity
  - Indexed for query performance
  - Migration script provided for seamless deployment

### 3. UI/UX Considerations
- **Status Display**: Color-coded badges (pending=yellow, approved=green, rejected=orange, deleted=gray)
- **Action Buttons**: Separate buttons for each status change, disabled when already in that state
- **Filtering**: Dedicated status filter dropdown instead of boolean filter
- **Statistics**: Only approved entries counted (maintains existing behavior)

## Implementation Details

### Type System
```typescript
export type EntryStatus = 'pending' | 'approved' | 'rejected' | 'deleted';

interface Entry {
  // ... existing fields
  status?: EntryStatus;        // New field (optional for compatibility)
  approved?: boolean;          // Existing field (kept for compatibility)
}
```

### API Contract

**GET /api/entries**
```
Query Parameters:
- status: string (optional) - Filter by specific status
- approved: boolean (optional) - Legacy filter (backward compatible)
- Other filters: store_name, date_of_purchase, date_from, date_to

Response: Entry[]
```

**POST /api/entries**
```
Request Body:
{
  store_name: string,
  // ... other fields
  status?: string,      // Defaults to 'pending'
  approved?: boolean    // Defaults to false
}

Response: Entry (with status and approved fields)
```

**PUT /api/entries/:id**
```
Request Body:
{
  // All entry fields including status
  status?: string,
  approved?: boolean
}

Response: Entry (updated with status and approved fields)
```

### Query Example

Filter by status:
```bash
GET /api/entries?status=approved
GET /api/entries?status=pending
GET /api/entries?status=rejected
GET /api/entries?status=deleted
```

Combine filters:
```bash
GET /api/entries?status=approved&store_name=Walmart&date_from=2024-01-01&date_to=2024-12-31
```

## Component Hierarchy

```
App (page.tsx)
├── FilterBar (status filter + other filters)
├── EntryList (displays entries with status badges)
└── EntryDetail (view/edit entry with status actions)
    └── LineItemsEditor (line items management)
```

## State Management

### Home Page (page.tsx)
```typescript
const filters = {
  store_name: string,
  date_of_purchase: string,
  date_from: string,
  date_to: string,
  approved: string,        // Legacy
  status: string          // New
}

const selectedEntry: Entry | null

// Handlers
handleSave(entry)         // Update entry
handleApprove()           // Set status='approved'
handleReject()            // Set status='rejected'
handleDelete()            // Set status='deleted'
```

## Color Coding System

| Status | Background | Text | Use Case |
|--------|-----------|------|----------|
| pending | yellow-100 | yellow-800 | Awaiting review |
| approved | green-100 | green-800 | Accepted expense |
| rejected | red-100 | red-800 | Declined expense |
| deleted | gray-100 | gray-800 | Removed from records |

## Migration Path

### For Existing Data
```sql
-- Records with approved = true will show as 'approved'
-- Records with approved = false will show as 'pending'
-- This is handled transparently by the COALESCE() query
```

### Deployment Steps
1. Execute `MIGRATION_STATUS_FIELD.sql` on database
2. Deploy updated application
3. No data transformation needed - fallback logic handles it
4. Users see enhanced UI immediately

## Future Enhancements

Possible improvements without changing core architecture:

1. **Status History**: Track status changes over time
   - Add `status_changed_at` and `previous_status` fields
   - Maintain audit trail

2. **Status Reasons**: Track why status was changed
   - Add `rejection_reason` or `deletion_reason` fields
   - Provide context in notes

3. **User Roles**: Different status permissions
   - Some users can only approve
   - Some users can only reject
   - Admins can delete

4. **Status Notifications**: Alert on status changes
   - Email notifications
   - In-app notifications
   - Webhook integrations

5. **Bulk Actions**: Change multiple entries at once
   - Approve/reject batch
   - Filter by date range and change status

## Testing Checklist

- [ ] Database migration executes without errors
- [ ] New entries default to 'pending' status
- [ ] Approve button changes status to 'approved'
- [ ] Reject button changes status to 'rejected'
- [ ] Delete button changes status to 'deleted'
- [ ] Status badges display correct colors
- [ ] Status filter works for all 4 values
- [ ] Statistics only count 'approved' entries
- [ ] Legacy approved parameter still works
- [ ] Existing entries display with correct status
- [ ] API responses include both status and approved fields

## Troubleshooting

### Status showing as 'pending' for approved entries
- **Cause**: Database migration not run, status column null
- **Fix**: Execute migration script and refresh

### Status filter not working
- **Cause**: Old filter value still in URL params
- **Fix**: Clear browser cache or reset filters

### TypeScript errors with EntryStatus
- **Cause**: Types not properly imported
- **Fix**: Verify `EntryStatus` imported from `@/types`

## Code Examples

### React Hook Usage
```typescript
const [entry, setEntry] = useState<Entry>();

// Set status to approved
const handleApprove = async () => {
  const updated = { ...entry, status: 'approved', approved: true };
  await onSave(updated);
};

// Check current status
const isApproved = entry.status === 'approved';
const isPending = entry.status === 'pending';
```

### API Usage
```typescript
// Fetch all approved entries
const response = await fetch('/api/entries?status=approved');

// Create pending entry
const response = await fetch('/api/entries', {
  method: 'POST',
  body: JSON.stringify({ ...data, status: 'pending' })
});

// Update entry status
const response = await fetch(`/api/entries/${id}`, {
  method: 'PUT',
  body: JSON.stringify({ ...data, status: 'rejected' })
});
```

## Performance Considerations

- **Index on status**: Improves filter query performance
- **COALESCE in query**: Minimal overhead for backward compatibility
- **Frontend filtering**: All filtering done server-side
- **No N+1 queries**: Each fetch returns all needed data

## Security Considerations

- **Input validation**: Status values restricted to enum
- **Database constraints**: CHECK constraint prevents invalid values
- **SQL injection**: Parameterized queries used throughout
- **No privilege escalation**: Status changes performed by any user (consider adding role-based access in future)
