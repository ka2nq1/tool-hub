-- Tools are not rated: reviews are text, likes are the signal. Old ratings stay in the rows, unused.
alter table public.reviews alter column rating drop not null;
