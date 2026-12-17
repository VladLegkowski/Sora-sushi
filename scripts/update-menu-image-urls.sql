-- Point menu_items at the locally bundled images (src/assets/images is copied
-- into dist/src/assets by the build plugin, so /src/assets/... URLs resolve in
-- both dev and production). Run in the Supabase SQL editor.
UPDATE menu_items SET image_url = '/src/assets/images/cucumber-kappa-maki.jpg' WHERE id = 'kappa-maki';
UPDATE menu_items SET image_url = '/src/assets/images/avocado-sesame-maki.jpg' WHERE id = 'avocado-maki';
UPDATE menu_items SET image_url = '/src/assets/images/fresh-salmon-maki.jpg' WHERE id = 'salmon-maki';
UPDATE menu_items SET image_url = '/src/assets/images/tuna-tekka-maki.jpg' WHERE id = 'tuna-tekka-maki';
UPDATE menu_items SET image_url = '/src/assets/images/salmon-tuna-nigiri-duo.jpg' WHERE id = 'nigiri-duo';
UPDATE menu_items SET image_url = '/src/assets/images/spicy-salmon-dragon-roll.jpg' WHERE id = 'dragon-roll';
UPDATE menu_items SET image_url = '/src/assets/images/sora-sushi-evening-combo.jpg' WHERE id = 'evening-combo';
