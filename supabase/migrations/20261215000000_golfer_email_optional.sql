-- Past members can exist in the archive before (or without) having a login.
alter table golfers alter column email drop not null;
alter table golfers alter column first_name set default '';
