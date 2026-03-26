const SUPABASE_URL  = 'https://kgwxuqfidmxaobusgcyd.supabase.co';
const SUPABASE_KEY  = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imtnd3h1cWZpZG14YW9idXNnY3lkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ1MjI0MDMsImV4cCI6MjA5MDA5ODQwM30.cJxTn_Zl7ywwg0QcYkCjhBoTOam-jrnv8qZngu7TeCU';
const PRODUCTION_EMAILS = [
  'ebeauvais@len-axis.fr'
];

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

function isProductionUser(email) {
  return PRODUCTION_EMAILS.includes(email?.toLowerCase());
}