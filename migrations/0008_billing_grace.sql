-- Track the first observed past_due transition, not subsequent retry deliveries.
ALTER TABLE billingSubscription ADD COLUMN pastDueSince TEXT;

-- Legacy rows have no first-transition timestamp. Use their last known update
-- once at migration; subsequent retries must not extend this deadline.
UPDATE billingSubscription SET pastDueSince = updatedAt WHERE status = 'past_due';
