// Conexión con Supabase (panel de Quim, ruleta y blog).
// La clave "anon / publishable" es pública por diseño: la seguridad está en las reglas (RLS) de supabase/schema.sql.
// NUNCA pongas aquí la clave "service_role" / "secret".
// Proyecto: Supabase, organización "The Cube del Alma" (plan gratuito), proyecto "thecube".
// Si se dejan vacías, la web funciona igual que antes (ruleta con premios por defecto, sin blog) y el panel abre en modo demo.
window.CUBE_CONFIG = {
  supabaseUrl: 'https://cjgqdhhkispkevskogbd.supabase.co',
  supabaseKey: 'sb_publishable_wBXEMJha6fS3I_iTu1qCxA_GLtGuSBF',
  adminEmail: 'panel.thecube@gmail.com', // usuario del panel (Supabase → Authentication → Users); en /admin solo se pide la contraseña
  empEmail: 'equipo.thecube@example.com', // usuario de empleados (/emp): solo reservas y canjear códigos
};
