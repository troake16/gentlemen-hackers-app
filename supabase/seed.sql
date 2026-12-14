-- Trips and 2027 courses (applied to production 2026-12-14).
insert into trips (year, name, location, start_date, end_date, first_tee_at, is_active) values
 (2027, 'Ocean City, MD', 'Ocean City, MD', '2027-04-09', '2027-04-11', '2027-04-09 08:00-04', true),
 (2026, 'Ocean City, MD', 'Ocean City, MD', null, null, null, false),
 (2025, 'Myrtle Beach, SC', 'Myrtle Beach, SC', null, null, null, false),
 (2024, 'Ocean City, MD', 'Ocean City, MD', null, null, null, false),
 (2023, 'Ocean City, MD', 'Ocean City, MD', null, null, null, false);
insert into courses (name) values ('Ocean Pines Golf Club'), ('River Run Golf Club'), ('Bear Trap Dunes');
