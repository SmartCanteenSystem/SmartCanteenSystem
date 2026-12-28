CREATE TABLE dish_reviews (
  line_id bigint PRIMARY KEY REFERENCES order_items(id),
  body varchar(400) NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 400),
  created_at timestamptz NOT NULL DEFAULT now(),
  state text NOT NULL DEFAULT 'PUBLIC' CHECK (state IN ('PUBLIC','PENDING','REMOVED','RESTORED')),
  moderated_by bigint REFERENCES users(id),
  moderated_at timestamptz
);
CREATE INDEX review_moderation ON dish_reviews(state,created_at);
CREATE TABLE dish_reports (
  line_id bigint NOT NULL REFERENCES dish_reviews(line_id),
  reporter bigint NOT NULL REFERENCES users(id),
  reason text NOT NULL CHECK (reason IN ('ABUSE','SPAM','PRIVACY')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(line_id,reporter)
);
ALTER TABLE dish_reviews ADD COLUMN penalty integer,
  ADD CONSTRAINT valid_review_penalty CHECK (
    (state='REMOVED' AND penalty IS NOT NULL AND penalty BETWEEN 1 AND 500)
    OR (state<>'REMOVED' AND penalty IS NULL));
ALTER TABLE orders ADD COLUMN penalty_line bigint REFERENCES dish_reviews(line_id),
  ADD COLUMN review_penalty integer NOT NULL DEFAULT 0,
  ADD CONSTRAINT valid_order_penalty CHECK (
    (penalty_line IS NULL AND review_penalty=0) OR
    (penalty_line IS NOT NULL AND review_penalty BETWEEN 1 AND 500));
CREATE UNIQUE INDEX one_review_penalty ON orders(penalty_line)
  WHERE penalty_line IS NOT NULL AND (status<>'CANCELLED' OR payment_status IN ('VERIFIED','REFUNDED'));
