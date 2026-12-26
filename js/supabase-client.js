// supabase-client.js — AtılımNest
// HTML'de şu sırayla yükle:
//   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js"></script>
//   <script src="../js/supabase-client.js"></script>
// Sonrasında window.sb her sayfada kullanılabilir.

(function () {
  var URL  = 'https://cvudlgbufmxirqkmkbxq.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN2dWRsZ2J1Zm14aXJxa21rYnhxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUyMTk2MDQsImV4cCI6MjA5MDc5NTYwNH0.WzgdkpwVIodWiezc0uVVcEwGyGt_BKPbwq95po1qwus';
  window.sb = window.supabase.createClient(URL, ANON);
})();