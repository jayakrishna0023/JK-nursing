-- Starter catalogue. Run after schema.sql (SQL Editor → Run).
-- image_url paths are relative to the site, so they work when the site is
-- deployed with its img/ folder. Replace them with Storage URLs as you upload
-- your own photos from the admin console.
insert into public.products
  (name, latin, category, price, mrp, stock, rating, tag, image_url, gallery, lux, water_ml, pet_safe, care_level, light_level, description)
values
  ('Monstera','Monstera deliciosa','Foliage',899,1299,84,4.8,'Bestseller','img/p1.jpg','{img/p9.jpg,img/p29.jpg}','2,000–8,000',400,false,1,2,'Split, glossy leaves that open wider with every new frond. Grows into a statement piece in a bright living room.'),
  ('Snake Plant','Dracaena trifasciata','Air purifying',549,749,120,4.9,'Low care','img/p36.jpg','{img/p12.jpg,img/p35.jpg}','500–6,000',150,false,0,0,'Upright, banded blades that keep exchanging CO₂ at night. Tolerates low light and missed waterings.'),
  ('Fiddle Leaf Fig','Ficus lyrata','Foliage',1299,1699,22,4.5,'Premium','img/p23.jpg','{img/p28.jpg,img/p30.jpg}','5,000–12,000',500,false,2,2,'Violin-shaped leaves on a slender trunk. Wants a bright corner and a steady routine.'),
  ('Spider Plant','Chlorophytum comosum','Air purifying',349,499,9,4.7,'Low stock','img/p13.jpg','{img/p28.jpg}','1,000–5,000',200,true,0,1,'Arching striped foliage with baby plantlets. Pet-safe and happy on a shelf.'),
  ('Calathea Orbifolia','Goeppertia orbifolia','Foliage',799,1049,31,4.4,'New','img/p22.jpg','{img/p29.jpg}','1,000–4,000',300,true,2,1,'Broad round leaves painted with silver stripes. Loves humidity and filtered light.'),
  ('Zebra Haworthia','Haworthiopsis attenuata','Succulents',299,399,64,4.6,'','img/p2.jpg','{img/p6.jpg}','3,000–10,000',60,true,0,2,'Compact striped rosette in a mint ceramic pot. A good first plant for a sunny desk.'),
  ('Moth Orchid','Phalaenopsis hybrid','Flowering',1099,1399,40,4.7,'Gift pick','img/p26.jpg','{img/p28.jpg}','1,500–5,000',100,true,1,1,'Arching sprays of magenta blooms that last eight to twelve weeks.'),
  ('Ginseng Bonsai','Ficus microcarpa','Bonsai',1199,1599,27,4.7,'','img/p10.jpg','{img/p15.jpg}','3,000–10,000',250,false,2,2,'Sculpted root base and a tight canopy. A living object for a calm desk.'),
  ('Heartleaf Philodendron','Philodendron hederaceum','Trailing',449,599,88,4.8,'','img/p31.jpg','{img/p29.jpg}','800–5,000',200,false,0,1,'Heart-shaped leaves on trailing vines. Ships in a ready-to-hang planter.'),
  ('Rubber Plant','Ficus elastica','Foliage',649,899,46,4.6,'','img/p7.jpg','{img/p28.jpg}','2,000–8,000',350,false,1,2,'Thick, glossy, deep-green leaves on an upright stem. Grows into an indoor tree.'),
  ('Pincushion Cactus','Mammillaria spinosissima','Succulents',399,549,52,4.6,'In bloom','img/p24.jpg','{img/p4.jpg}','10,000+',50,false,0,2,'Dense spines and a crown of magenta flowers in a white matte pot.'),
  ('Topiary Boxwood','Buxus sempervirens','Outdoor',1499,1999,18,4.5,'','img/p8.jpg','{img/p16.jpg}','Full sun',600,false,1,2,'Hand-clipped ball on a natural trunk, for entrances and balconies.');

-- Make yourself an admin (after signing in once on the site with this email):
-- update public.profiles set role = 'admin' where email = 'you@yourcompany.com';
