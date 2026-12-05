-- First create a confirmed user in Authentication > Users. Replace email.
-- Run as SQL Editor administrator, never from browser JS.
insert into public.cvsg_profiles(user_id,role,display_name)
select id,'admin','Quản trị CVSG' from auth.users where email='REPLACE_WITH_YOUR_EMAIL'
on conflict(user_id) do update set role='admin',enabled=true;
-- Create parent/operator auth users in the same way, then:
-- insert into public.cvsg_profiles(user_id,role,display_name)
-- select id,'parent','Phụ huynh mẫu' from auth.users where email='parent@example.com';
-- Grant each user access to their event/student from Admin > Quyền xem.
