# Previo · LP sinistre

Landing page de test du projet Previo (Startup Weekend Nantes 2026).

- Page statique : `index.html`, `styles.css`, `app.js`, servie par GitHub Pages.
- Les demandes sont écrites dans Supabase (projet murmur) : table `lp_leads`, événements dans `lp_events`, photos dans le dépôt privé `lp-photos`.
- La configuration (URL et clé publique Supabase) est en bas de `index.html`, dans `window.PREVIO_CONFIG`.
- Mesurer une source : ajouter `?src=nom-du-groupe` au lien partagé.
- `supabase.sql` crée les tables, les droits (écriture seule pour le site) et les requêtes de lecture.
