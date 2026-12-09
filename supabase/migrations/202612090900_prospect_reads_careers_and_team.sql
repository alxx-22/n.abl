-- Research reads four pages of a company's site, not three, with more room
-- for their text.
--
-- The page picker now looks for careers, then about or team, then what
-- they sell, then who they sell to (prospect.mjs, WORTH_READING). Four
-- kinds need four pages after the home page to each get one; three would
-- always drop who they sell to. The text budget rises with it so each page
-- keeps about as much as it had: 12,000 characters over five pages against
-- 9,000 over three or four.
update public.prospect_setting set value = '5'::jsonb where key = 'pages_per_site';
update public.prospect_setting set value = '12000'::jsonb where key = 'max_page_chars';
