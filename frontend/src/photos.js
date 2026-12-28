export const sheets = [
  [
    "Aloo Paratha",
    "Masala Dosa",
    "Medu Vada",
    "Upma",
    "Paneer Tikka",
    "French Fries",
    "Samosa",
    "Bombay Grilled Sandwich",
    "Pav Bhaji",
    "Pani Puri",
    "Veg Momos",
    "Cheese Corn Pizza",
    "Bhel Puri",
    "Dahi Papdi Chaat",
    "Kothimbir Vadi",
    "Paneer Kathi Roll",
  ],
  [
    "Paneer Butter Masala",
    "Chole Bhature",
    "Veg Biryani",
    "Dal Khichdi",
    "Pink Sauce Pasta",
    "Veg Hakka Noodles",
    "Veg Fried Rice",
    "Curd Rice",
    "Cold Coffee",
    "Mint Soda",
    "Mango Lassi",
    "Rose Milk",
    "Gulab Jamun",
    "Brownie Sundae",
    "Jalebi",
    "Fruit Salad",
  ],
];

// Production covers are local so viewing a menu does not contact an image service.
export const additional=["Sabudana Khichdi","Paneer Paratha","Methi Thepla","Bread Butter","Moong Dal Chilla","Besan Chilla","Thalipeeth","Plain Dosa","Mysore Masala Dosa","Cheese Dosa","Rava Dosa","Onion Uttapam","Tomato Uttapam","Appe","Kachori","Misal Pav","Dabeli","Kanda Bhaji","Batata Bhaji","Sabudana Vada","Bread Pakora","Sev Puri","Dahi Puri","Ragda Pattice","Samosa Chaat","Aloo Tikki Chaat","Corn Chaat","Sprouts Chaat","Papdi Chaat","Veg Sandwich","Cheese Corn Sandwich","Paneer Tikka Sandwich","Cucumber Sandwich","Aloo Toast","Veg Frankie","Paneer Wrap","Cheese Chilli Toast","Schezwan Veg Roll","Veg Burger","Aloo Tikki Burger","Paneer Burger","Margherita Pizza","Paneer Tikka Pizza","Peri Peri Fries","White Sauce Pasta","Red Sauce Pasta","Schezwan Rice","Chilli Garlic Noodles","Veg Manchurian","Chilli Paneer","Veg Spring Rolls","Steamed Veg Momos","Fried Veg Momos","Manchow Soup","Mini Thali","Veg Thali","Dal Rice","Chole Rice","Veg Pulao","Paneer Biryani","Ginger Tea","Filter Coffee","Lemon Soda","Nimbu Pani","Buttermilk","Sweet Lassi","Mango Shake","Chocolate Shake","Rasgulla","Rasmalai","Shrikhand","Rice Kheer","Gajar Halwa","Moong Dal Halwa","Malai Kulfi","Fruit Custard","Indian Cutting Chai","Veg Maggi","Vegetable Sandwich","Indian vegetarian lunch plate","Vegetable Dalia","Matar Poha","Lemon Rice","Curd Vada","Palak Pakora","Chana Chaat","Corn Spinach Toast","Potato Wedges","Veg Clear Soup","Jeera Rice","Basundi","Puran Poli","Plain Rice","Dal Fry","Chocolate Brownie","Pav Bhaji"];
const normalize=name=>String(name||"").trim().toLowerCase().replace(/\s+/g," ");
const coverIndex=new Map(additional.map((name,i)=>[normalize(name),i]));
export function localCover(name){
  const i=coverIndex.get(normalize(name));
  if(i==null)return null;
  return {src:"/food-"+Math.floor(i/16)+".webp",position:(i%4)*100/3+"% "+(Math.floor(i/4)%4)*100/3+"%"};
}
export function canonical(name){
  return sheets.flat().find(n=>normalize(n)===normalize(name))||name;
}
