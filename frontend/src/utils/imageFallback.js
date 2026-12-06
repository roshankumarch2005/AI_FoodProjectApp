export function getFallbackFoodImage(name = "", type = "dish") {
  const lower = String(name).toLowerCase();

  if (type === "restaurant") {
    if (/kfc|burger|fried|chicken|wings|crispy/.test(lower)) {
      return "/images/generated/crispy-chicken-restaurant.jpg";
    }
    return "/images/generated/imperial-restaurant.jpg";
  }

  if (/biryani|biriyani|pulao/.test(lower)) return "/images/generated/biryani-dum.jpg";
  if (/naan|roti|paratha|kulcha|bread/.test(lower)) return "/images/generated/butter-naan.jpg";
  if (/soup/.test(lower)) return "/images/generated/lemon-coriander-soup.jpg";
  if (/burger|sandwich|zinger|roll/.test(lower)) return "/images/generated/chicken-burger.jpg";
  if (/tenders|popcorn|nugget/.test(lower)) return "/images/generated/crispy-tenders.jpg";
  if (/bucket|wing|fried chicken|original recipe/.test(lower)) {
    return "/images/generated/fried-chicken-bucket.jpg";
  }
  if (/cake|dessert|chocolate|brownie|sweet|gulab|jamun/.test(lower)) {
    return "/images/generated/chocolate-cake.jpg";
  }
  if (/tandoor|grill|tikka|kebab|platter/.test(lower)) {
    return "/images/generated/tandoori-platter.jpg";
  }
  if (/mutton|curry|masala|rogan|gravy|butter/.test(lower)) {
    return "/images/generated/mutton-curry.jpg";
  }

  return "/images/generated/imperial-restaurant.jpg";
}
