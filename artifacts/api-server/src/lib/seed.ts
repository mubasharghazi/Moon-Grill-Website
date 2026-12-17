import { db } from "@workspace/db";
import {
  branchesTable,
  menuCategoriesTable,
  menuItemsTable,
  menuVariantsTable,
  addonGroupsTable,
  addonOptionsTable,
  menuItemAddonGroupsTable,
  branchMenuItemsTable,
  promotionsTable,
  ordersTable,
  orderItemsTable,
  restaurantTablesTable,
  reservationsTable,
  websiteSettingsTable,
  heroSlidesTable,
  testimonialsTable,
  restaurantEventsTable,
} from "@workspace/db";
import { logger } from "./logger";

let seededPromise: Promise<void> | null = null;

export function ensureSeeded(): Promise<void> {
  if (!seededPromise) {
    seededPromise = runSeed().catch((err) => {
      seededPromise = null;
      logger.error({ err }, "Failed to seed database");
      throw err;
    });
  }
  return seededPromise;
}

async function runSeed() {
  const existingBranches = await db.select().from(branchesTable).limit(1);
  if (existingBranches.length > 0) {
    return;
  }

  logger.info("Seeding Moon Grill RMS initial data...");

  // 1. Branches
  const [zafarwal, narowal] = await db
    .insert(branchesTable)
    .values([
      {
        name: "Moon Grill — Zafarwal",
        slug: "zafarwal",
        tagline: "Flagship Charcoal Kitchen & Family Dining",
        city: "Zafarwal",
        address: "Main Shakargarh Road, Near Tehsil Chowk, Zafarwal",
        phone: "+92 300 5421108",
        email: "zafarwal@moongrill.pk",
        openingHours: "Daily: 12:00 PM – 12:30 AM",
        latitude: 32.3446,
        longitude: 74.8999,
        isOpen: true,
        acceptingOrders: true,
        statusMessage: "Accepting Dine-in, Takeaway & Delivery",
        dineInEnabled: true,
        pickupEnabled: true,
        deliveryEnabled: true,
        estimatedPrepMinutes: 25,
        estimatedDeliveryMinutes: 35,
        taxRatePercent: 0,
        serviceChargePercent: 0,
        deliveryZones: [
          { name: "Zafarwal City Center", fee: 150, minOrder: 800, estimatedMinutes: 30 },
          { name: "Model Town & Tehsil Road", fee: 200, minOrder: 1000, estimatedMinutes: 35 },
          { name: "Surrounding Chak Areas", fee: 300, minOrder: 1500, estimatedMinutes: 45 },
        ],
        paymentConfig: {
          codEnabled: true,
          cashAtRestaurantEnabled: true,
          bankTransferEnabled: true,
          bankName: "Meezan Bank Limited",
          bankAccountTitle: "Moon Grill Hospitality Zafarwal",
          bankAccountNumber: "0218-0105482910",
          bankIban: "PK48MEZN0002180105482910",
          qrPaymentEnabled: true,
          qrCodeLabel: "Raast / JazzCash Merchant QR — Zafarwal",
          qrCodeValue: "RAAST-PK-MOONGRILL-ZAFARWAL-03005421108",
          qrInstructions: "Scan with any Pakistani banking app, JazzCash, or EasyPaisa, then upload your payment screenshot below.",
        },
      },
      {
        name: "Moon Grill Family Restaurant — Jassar/Narowal",
        slug: "jassar-narowal",
        tagline: "Grand Family Hall, Rooftop BBQ & Steaks",
        city: "Narowal",
        address: "Circular Road, Jassar Bypass Chowk, Narowal",
        phone: "+92 301 8842209",
        email: "narowal@moongrill.pk",
        openingHours: "Daily: 12:00 PM – 1:00 AM",
        latitude: 32.1014,
        longitude: 74.873,
        isOpen: true,
        acceptingOrders: true,
        statusMessage: "Accepting Dine-in, Takeaway & Delivery",
        dineInEnabled: true,
        pickupEnabled: true,
        deliveryEnabled: true,
        estimatedPrepMinutes: 25,
        estimatedDeliveryMinutes: 40,
        taxRatePercent: 0,
        serviceChargePercent: 0,
        deliveryZones: [
          { name: "Narowal City & Circular Road", fee: 150, minOrder: 800, estimatedMinutes: 30 },
          { name: "Jassar Bypass & Civil Lines", fee: 200, minOrder: 1000, estimatedMinutes: 38 },
          { name: "University Road & New City", fee: 250, minOrder: 1400, estimatedMinutes: 45 },
        ],
        paymentConfig: {
          codEnabled: true,
          cashAtRestaurantEnabled: true,
          bankTransferEnabled: true,
          bankName: "HBL — Habib Bank Limited",
          bankAccountTitle: "Moon Grill Family Restaurant Narowal",
          bankAccountNumber: "1492-7901483203",
          bankIban: "PK82HABB0014927901483203",
          qrPaymentEnabled: true,
          qrCodeLabel: "Raast / EasyPaisa Merchant QR — Narowal",
          qrCodeValue: "RAAST-PK-MOONGRILL-NAROWAL-03018842209",
          qrInstructions: "Scan via Raast or EasyPaisa, transfer the exact grand total, and upload your receipt for verification.",
        },
      },
    ])
    .returning();

  // 2. Categories
  const categories = await db
    .insert(menuCategoriesTable)
    .values([
      {
        name: "Desi & Karahi",
        slug: "desi-karahi",
        description: "Slow-simmered traditional karahis, boneless handis, and heirloom shorbas cooked in pure desi ghee.",
        imageUrl: "/images/dish-mutton-karahi.jpg",
        sortOrder: 1,
        isPublished: true,
      },
      {
        name: "Steaks & Continental",
        slug: "steaks-continental",
        description: "Cast-iron sizzler steaks, stuffed chicken supreme, and creamy artisan pastas.",
        imageUrl: "/images/dish-steak.jpg",
        sortOrder: 2,
        isPublished: true,
      },
      {
        name: "BBQ & Seafood",
        slug: "bbq-seafood",
        description: "Live charcoal platters, smoky seekh kababs, crispy finger fish, and spiced tawa fish.",
        imageUrl: "/images/dish-bbq-platter.jpg",
        sortOrder: 3,
        isPublished: true,
      },
      {
        name: "Fast Food & Pizza",
        slug: "fast-food-pizza",
        description: "Flame-grilled signature burgers and stone-baked loaded artisan pizzas.",
        imageUrl: "/images/dish-burger.jpg",
        sortOrder: 4,
        isPublished: true,
      },
      {
        name: "Sides",
        slug: "sides",
        description: "Warm tandoori breads, flaky parathas, and hearty soups to complete your table.",
        imageUrl: "/images/dish-chicken-karahi.jpg",
        sortOrder: 5,
        isPublished: true,
      },
      {
        name: "Desserts & Drinks",
        slug: "desserts-drinks",
        description: "Hot Turkish cheese kunafa, specialty espresso coffee, and house-crafted refreshers.",
        imageUrl: "/images/dish-kunafa.jpg",
        sortOrder: 6,
        isPublished: true,
      },
    ])
    .returning();

  const catBySlug = Object.fromEntries(categories.map((c) => [c.slug, c.id]));

  // 3. Add-on Groups & Options
  const [spiceGroup, toppingsGroup, saucesGroup, breadsGroup, drinksGroup] = await db
    .insert(addonGroupsTable)
    .values([
      {
        name: "Spice Preference",
        description: "Select how our chefs season your dish",
        isRequired: true,
        minSelect: 1,
        maxSelect: 1,
      },
      {
        name: "Extra Cheese & Toppings",
        description: "Customize with rich cheese and gourmet toppings",
        isRequired: false,
        minSelect: 0,
        maxSelect: 4,
      },
      {
        name: "Signature Dips & Sauces",
        description: "House-made sauces served fresh on the side",
        isRequired: false,
        minSelect: 0,
        maxSelect: 3,
      },
      {
        name: "Tandoor Breads",
        description: "Pair your karahi or BBQ with fresh clay-oven breads",
        isRequired: false,
        minSelect: 0,
        maxSelect: 4,
      },
      {
        name: "Chilled Beverages",
        description: "Add refreshing drinks to your order",
        isRequired: false,
        minSelect: 0,
        maxSelect: 3,
      },
    ])
    .returning();

  await db.insert(addonOptionsTable).values([
    // Spice
    { addonGroupId: spiceGroup.id, name: "Mild & Aromatic", price: 0, isAvailable: true, sortOrder: 1 },
    { addonGroupId: spiceGroup.id, name: "Medium Traditional", price: 0, isAvailable: true, sortOrder: 2 },
    { addonGroupId: spiceGroup.id, name: "Lahori Spicy", price: 0, isAvailable: true, sortOrder: 3 },
    // Toppings
    { addonGroupId: toppingsGroup.id, name: "Extra Mozzarella Cheese", price: 180, isAvailable: true, sortOrder: 1 },
    { addonGroupId: toppingsGroup.id, name: "Sauteed Mushrooms", price: 150, isAvailable: true, sortOrder: 2 },
    { addonGroupId: toppingsGroup.id, name: "Pickled Jalapenos", price: 90, isAvailable: true, sortOrder: 3 },
    { addonGroupId: toppingsGroup.id, name: "Black Olives", price: 110, isAvailable: true, sortOrder: 4 },
    // Sauces
    { addonGroupId: saucesGroup.id, name: "Garlic Mayo Dip", price: 80, isAvailable: true, sortOrder: 1 },
    { addonGroupId: saucesGroup.id, name: "Fresh Mint Raita", price: 100, isAvailable: true, sortOrder: 2 },
    { addonGroupId: saucesGroup.id, name: "Smoky Chipotle Dip", price: 110, isAvailable: true, sortOrder: 3 },
    { addonGroupId: saucesGroup.id, name: "Creamy Mushroom Sauce", price: 160, isAvailable: true, sortOrder: 4 },
    // Breads
    { addonGroupId: breadsGroup.id, name: "Roghni Naan", price: 120, isAvailable: true, sortOrder: 1 },
    { addonGroupId: breadsGroup.id, name: "Garlic Butter Naan", price: 150, isAvailable: true, sortOrder: 2 },
    { addonGroupId: breadsGroup.id, name: "Tandoori Paratha", price: 140, isAvailable: true, sortOrder: 3 },
    // Drinks
    { addonGroupId: drinksGroup.id, name: "Fresh Mint Margarita", price: 320, isAvailable: true, sortOrder: 1 },
    { addonGroupId: drinksGroup.id, name: "Soft Drink (345ml)", price: 140, isAvailable: true, sortOrder: 2 },
    { addonGroupId: drinksGroup.id, name: "Mineral Water (Large)", price: 110, isAvailable: true, sortOrder: 3 },
  ]);

  // 4. Menu Items + Variants + Addon Groups + Branch Settings
  const itemDefs = [
    {
      categorySlug: "desi-karahi",
      name: "Mutton Patyala Karahi",
      slug: "mutton-patyala-karahi",
      sku: "MG-DK-01",
      description: "Our crown jewel: tender bone-in mutton wok-seared with vine tomatoes, cracked black pepper, fresh julienned ginger, and pure desi ghee.",
      imageUrl: "/images/dish-mutton-karahi.jpg",
      basePrice: 2450,
      compareAtPrice: 2700,
      isFeatured: true,
      isPopular: true,
      isNew: false,
      prepTimeMinutes: 30,
      kitchenStation: "Karahi & Desi",
      dietaryTags: ["Halal", "Chef Signature"],
      allergens: ["Dairy"],
      variants: [
        { name: "Half (500g)", price: 2450, sortOrder: 1 },
        { name: "Full (1kg)", price: 4650, sortOrder: 2 },
      ],
      addonGroupIds: [spiceGroup.id, breadsGroup.id, saucesGroup.id, drinksGroup.id],
    },
    {
      categorySlug: "desi-karahi",
      name: "Mutton Kabab Masala",
      slug: "mutton-kabab-masala",
      sku: "MG-DK-02",
      description: "Charcoal-grilled mutton seekh kababs folded into a velvety caramelized onion and roasted tomato masala.",
      imageUrl: "/images/dish-mutton-karahi.jpg",
      basePrice: 1950,
      compareAtPrice: null,
      isFeatured: false,
      isPopular: true,
      isNew: false,
      prepTimeMinutes: 25,
      kitchenStation: "Karahi & Desi",
      dietaryTags: ["Halal"],
      allergens: [],
      variants: [],
      addonGroupIds: [spiceGroup.id, breadsGroup.id, saucesGroup.id],
    },
    {
      categorySlug: "desi-karahi",
      name: "Mutton Boneless Handi",
      slug: "mutton-boneless-handi",
      sku: "MG-DK-03",
      description: "Slow-braised boneless mutton cubes in an earthen clay handi enriched with roasted cumin, cream, and kasuri methi.",
      imageUrl: "/images/dish-mutton-karahi.jpg",
      basePrice: 2250,
      compareAtPrice: null,
      isFeatured: false,
      isPopular: false,
      isNew: false,
      prepTimeMinutes: 28,
      kitchenStation: "Karahi & Desi",
      dietaryTags: ["Halal", "Gluten Free"],
      allergens: ["Dairy"],
      variants: [
        { name: "Half Handi", price: 2250, sortOrder: 1 },
        { name: "Full Handi", price: 4200, sortOrder: 2 },
      ],
      addonGroupIds: [spiceGroup.id, breadsGroup.id, drinksGroup.id],
    },
    {
      categorySlug: "desi-karahi",
      name: "Moon Special Chicken Karahi",
      slug: "moon-special-chicken-karahi",
      sku: "MG-DK-04",
      description: "Fresh farm chicken tossed on high flame with green chilies, crushed coriander, butter glaze, and Moon Grill's secret spice blend.",
      imageUrl: "/images/dish-chicken-karahi.jpg",
      basePrice: 1350,
      compareAtPrice: null,
      isFeatured: true,
      isPopular: true,
      isNew: false,
      prepTimeMinutes: 22,
      kitchenStation: "Karahi & Desi",
      dietaryTags: ["Halal", "Best Seller"],
      allergens: ["Dairy"],
      variants: [
        { name: "Half (500g)", price: 1350, sortOrder: 1 },
        { name: "Full (1kg)", price: 2490, sortOrder: 2 },
      ],
      addonGroupIds: [spiceGroup.id, breadsGroup.id, saucesGroup.id, drinksGroup.id],
    },
    {
      categorySlug: "desi-karahi",
      name: "Desi Murgh Shorba",
      slug: "desi-murgh-shorba",
      sku: "MG-DK-05",
      description: "Authentic village-style organic desi chicken simmered gently in aromatic bone broth with whole cardamom and cloves.",
      imageUrl: "/images/dish-chicken-karahi.jpg",
      basePrice: 1850,
      compareAtPrice: null,
      isFeatured: false,
      isPopular: false,
      isNew: false,
      prepTimeMinutes: 30,
      kitchenStation: "Karahi & Desi",
      dietaryTags: ["Halal", "Traditional"],
      allergens: [],
      variants: [
        { name: "Half", price: 1850, sortOrder: 1 },
        { name: "Full", price: 3450, sortOrder: 2 },
      ],
      addonGroupIds: [spiceGroup.id, breadsGroup.id],
    },
    {
      categorySlug: "steaks-continental",
      name: "Mushroom Steak",
      slug: "mushroom-steak",
      sku: "MG-SC-01",
      description: "Flame-charred prime chicken or beef fillet served sizzling on cast iron with creamy forest mushroom sauce, herb mashed potatoes, and charred seasonal vegetables.",
      imageUrl: "/images/dish-steak.jpg",
      basePrice: 1890,
      compareAtPrice: 2100,
      isFeatured: true,
      isPopular: true,
      isNew: false,
      prepTimeMinutes: 22,
      kitchenStation: "Grill",
      dietaryTags: ["Halal", "High Protein"],
      allergens: ["Dairy"],
      variants: [
        { name: "Chargrilled Chicken Steak", price: 1890, sortOrder: 1 },
        { name: "Prime Beef Tenderloin Steak", price: 2650, sortOrder: 2 },
      ],
      addonGroupIds: [toppingsGroup.id, saucesGroup.id, drinksGroup.id],
    },
    {
      categorySlug: "steaks-continental",
      name: "Alfredo Chicken Pasta",
      slug: "alfredo-chicken-pasta",
      sku: "MG-SC-02",
      description: "Silky fettuccine tossed in aged parmesan cream sauce, crowned with sliced herb-grilled chicken breast and toasted garlic bread.",
      imageUrl: "/images/dish-steak.jpg",
      basePrice: 1290,
      compareAtPrice: null,
      isFeatured: false,
      isPopular: true,
      isNew: false,
      prepTimeMinutes: 18,
      kitchenStation: "Main Kitchen",
      dietaryTags: ["Halal"],
      allergens: ["Dairy", "Gluten"],
      variants: [],
      addonGroupIds: [toppingsGroup.id, drinksGroup.id],
    },
    {
      categorySlug: "steaks-continental",
      name: "Stuffed Chicken",
      slug: "stuffed-chicken",
      sku: "MG-SC-03",
      description: "Golden-seared chicken breast filled with melted cheddar, spinach, and roasted herbs, finished with a light tarragon glaze.",
      imageUrl: "/images/dish-steak.jpg",
      basePrice: 1650,
      compareAtPrice: null,
      isFeatured: false,
      isPopular: false,
      isNew: true,
      prepTimeMinutes: 24,
      kitchenStation: "Grill",
      dietaryTags: ["Halal"],
      allergens: ["Dairy"],
      variants: [],
      addonGroupIds: [saucesGroup.id, drinksGroup.id],
    },
    {
      categorySlug: "bbq-seafood",
      name: "Sizzling BBQ Platter",
      slug: "sizzling-bbq-platter",
      sku: "MG-BQ-01",
      description: "A theatrical charcoal feast featuring Malai Boti, Chicken Tikka, Reshmi Seekh Kababs, Mutton Chops, Afghani Pulao, and fresh naan.",
      imageUrl: "/images/dish-bbq-platter.jpg",
      basePrice: 2450,
      compareAtPrice: 2750,
      isFeatured: true,
      isPopular: true,
      isNew: false,
      prepTimeMinutes: 25,
      kitchenStation: "Grill",
      dietaryTags: ["Halal", "Sharing"],
      allergens: ["Dairy"],
      variants: [
        { name: "Platter for 2", price: 2450, sortOrder: 1 },
        { name: "Grand Family Platter (for 4)", price: 4600, sortOrder: 2 },
      ],
      addonGroupIds: [spiceGroup.id, saucesGroup.id, breadsGroup.id, drinksGroup.id],
    },
    {
      categorySlug: "bbq-seafood",
      name: "Special Finger Fish",
      slug: "special-finger-fish",
      sku: "MG-BQ-02",
      description: "Crisp golden-crusted freshwater river fish fillets marinated with ajwain and citrus, served with house tartar sauce and seasoned fries.",
      imageUrl: "/images/dish-fish.jpg",
      basePrice: 1550,
      compareAtPrice: null,
      isFeatured: false,
      isPopular: true,
      isNew: false,
      prepTimeMinutes: 18,
      kitchenStation: "Grill",
      dietaryTags: ["Halal", "Seafood"],
      allergens: ["Fish", "Gluten"],
      variants: [],
      addonGroupIds: [saucesGroup.id, drinksGroup.id],
    },
    {
      categorySlug: "bbq-seafood",
      name: "Tawa Fish",
      slug: "tawa-fish",
      sku: "MG-BQ-03",
      description: "Boneless fish seared on a seasoned iron tawa with roasted carom seeds, crushed red chili, and tangy tamarind finish.",
      imageUrl: "/images/dish-fish.jpg",
      basePrice: 1750,
      compareAtPrice: null,
      isFeatured: false,
      isPopular: false,
      isNew: false,
      prepTimeMinutes: 20,
      kitchenStation: "Grill",
      dietaryTags: ["Halal", "Seafood", "Gluten Free"],
      allergens: ["Fish"],
      variants: [],
      addonGroupIds: [spiceGroup.id, saucesGroup.id, breadsGroup.id],
    },
    {
      categorySlug: "fast-food-pizza",
      name: "Moon Special Burger",
      slug: "moon-special-burger",
      sku: "MG-FF-01",
      description: "Double-seared smashed patty on toasted brioche with aged cheddar, caramelized onions, smoky house sauce, and crispy fries.",
      imageUrl: "/images/dish-burger.jpg",
      basePrice: 790,
      compareAtPrice: null,
      isFeatured: false,
      isPopular: true,
      isNew: false,
      prepTimeMinutes: 14,
      kitchenStation: "Fast Food",
      dietaryTags: ["Halal"],
      allergens: ["Gluten", "Dairy"],
      variants: [
        { name: "Single Patty Meal", price: 790, sortOrder: 1 },
        { name: "Double Patty Feast", price: 1090, sortOrder: 2 },
      ],
      addonGroupIds: [toppingsGroup.id, saucesGroup.id, drinksGroup.id],
    },
    {
      categorySlug: "fast-food-pizza",
      name: "Grill Special Burger",
      slug: "grill-special-burger",
      sku: "MG-FF-02",
      description: "Charcoal-grilled peri-marinated chicken fillet topped with melted gouda, crisp iceberg, and garlic aioli.",
      imageUrl: "/images/dish-burger.jpg",
      basePrice: 850,
      compareAtPrice: null,
      isFeatured: false,
      isPopular: false,
      isNew: false,
      prepTimeMinutes: 14,
      kitchenStation: "Fast Food",
      dietaryTags: ["Halal"],
      allergens: ["Gluten", "Dairy"],
      variants: [],
      addonGroupIds: [toppingsGroup.id, saucesGroup.id, drinksGroup.id],
    },
    {
      categorySlug: "fast-food-pizza",
      name: "Moon Grill Signature Pizza",
      slug: "moon-grill-signature-pizza",
      sku: "MG-FF-03",
      description: "Hand-stretched stone-baked dough loaded with smoky charcoal chicken tikka, malai chunks, mozzarella, sweet peppers, and oregano.",
      imageUrl: "/images/dish-pizza.jpg",
      basePrice: 1450,
      compareAtPrice: null,
      isFeatured: true,
      isPopular: true,
      isNew: false,
      prepTimeMinutes: 18,
      kitchenStation: "Fast Food",
      dietaryTags: ["Halal"],
      allergens: ["Gluten", "Dairy"],
      variants: [
        { name: "Medium (10 inch)", price: 1450, sortOrder: 1 },
        { name: "Large (13 inch)", price: 2050, sortOrder: 2 },
        { name: "Party Crown (16 inch)", price: 2650, sortOrder: 3 },
      ],
      addonGroupIds: [toppingsGroup.id, saucesGroup.id, drinksGroup.id],
    },
    {
      categorySlug: "sides",
      name: "Tandoori Paratha",
      slug: "tandoori-paratha",
      sku: "MG-SD-01",
      description: "Multi-layered golden flaky paratha brushed with pure clarified butter and baked crisp inside our clay tandoor.",
      imageUrl: "/images/dish-chicken-karahi.jpg",
      basePrice: 140,
      compareAtPrice: null,
      isFeatured: false,
      isPopular: true,
      isNew: false,
      prepTimeMinutes: 8,
      kitchenStation: "Karahi & Desi",
      dietaryTags: ["Vegetarian"],
      allergens: ["Gluten", "Dairy"],
      variants: [],
      addonGroupIds: [],
    },
    {
      categorySlug: "sides",
      name: "Chicken Soup",
      slug: "chicken-soup",
      sku: "MG-SD-02",
      description: "Comforting slow-simmered chicken & sweet corn soup finished with egg ribbons, cracked pepper, and chili-vinegar condiments.",
      imageUrl: "/images/dish-chicken-karahi.jpg",
      basePrice: 420,
      compareAtPrice: null,
      isFeatured: false,
      isPopular: false,
      isNew: false,
      prepTimeMinutes: 10,
      kitchenStation: "Main Kitchen",
      dietaryTags: ["Halal"],
      allergens: ["Egg"],
      variants: [
        { name: "Single Bowl", price: 420, sortOrder: 1 },
        { name: "Family Pot (Serves 4)", price: 1290, sortOrder: 2 },
      ],
      addonGroupIds: [],
    },
    {
      categorySlug: "desserts-drinks",
      name: "Turkish Cheese Kunafa",
      slug: "turkish-cheese-kunafa",
      sku: "MG-DD-01",
      description: "Baked to order in a copper pan: crisp golden kataifi pastry stretched with molten sweet cheese, scented orange-blossom syrup, and crushed green pistachios.",
      imageUrl: "/images/dish-kunafa.jpg",
      basePrice: 1150,
      compareAtPrice: 1300,
      isFeatured: true,
      isPopular: true,
      isNew: true,
      prepTimeMinutes: 15,
      kitchenStation: "Drinks & Desserts",
      dietaryTags: ["Vegetarian", "Signature Dessert"],
      allergens: ["Dairy", "Tree Nuts", "Gluten"],
      variants: [
        { name: "Individual Copper Pan", price: 1150, sortOrder: 1 },
        { name: "Sharing Copper Pan", price: 1950, sortOrder: 2 },
      ],
      addonGroupIds: [drinksGroup.id],
    },
    {
      categorySlug: "desserts-drinks",
      name: "Artisanal Coffee & Desserts",
      slug: "artisanal-coffee-desserts",
      sku: "MG-DD-02",
      description: "Freshly pulled dark-roast espresso creations and velvety steamed milk coffees crafted at our barista bar.",
      imageUrl: "/images/dish-kunafa.jpg",
      basePrice: 450,
      compareAtPrice: null,
      isFeatured: false,
      isPopular: true,
      isNew: false,
      prepTimeMinutes: 6,
      kitchenStation: "Drinks & Desserts",
      dietaryTags: ["Vegetarian"],
      allergens: ["Dairy"],
      variants: [
        { name: "Cappuccino", price: 450, sortOrder: 1 },
        { name: "Caramel Latte", price: 540, sortOrder: 2 },
        { name: "Belgian Molten Lava Cake + Ice Cream", price: 790, sortOrder: 3 },
      ],
      addonGroupIds: [],
    },
  ];

  const insertedItems: Array<{ id: number; slug: string; name: string; basePrice: number; station: string }> = [];

  for (let i = 0; i < itemDefs.length; i++) {
    const def = itemDefs[i];
    const [item] = await db
      .insert(menuItemsTable)
      .values({
        categoryId: catBySlug[def.categorySlug],
        name: def.name,
        slug: def.slug,
        sku: def.sku,
        description: def.description,
        imageUrl: def.imageUrl,
        basePrice: def.basePrice,
        compareAtPrice: def.compareAtPrice,
        isPublished: true,
        isFeatured: def.isFeatured,
        isPopular: def.isPopular,
        isNew: def.isNew,
        prepTimeMinutes: def.prepTimeMinutes,
        kitchenStation: def.kitchenStation,
        dietaryTags: def.dietaryTags,
        allergens: def.allergens,
        sortOrder: i + 1,
      })
      .returning();

    insertedItems.push({
      id: item.id,
      slug: item.slug,
      name: item.name,
      basePrice: item.basePrice,
      station: item.kitchenStation,
    });

    if (def.variants.length > 0) {
      await db.insert(menuVariantsTable).values(
        def.variants.map((v) => ({
          menuItemId: item.id,
          name: v.name,
          price: v.price,
          isAvailable: true,
          sortOrder: v.sortOrder,
        })),
      );
    }

    if (def.addonGroupIds.length > 0) {
      await db.insert(menuItemAddonGroupsTable).values(
        def.addonGroupIds.map((gid) => ({
          menuItemId: item.id,
          addonGroupId: gid,
        })),
      );
    }

    // Enable on both branches (with slight branch price example on Narowal for 1 item to showcase multi-branch pricing)
    await db.insert(branchMenuItemsTable).values([
      {
        branchId: zafarwal.id,
        menuItemId: item.id,
        isAvailable: true,
        priceOverride: null,
        dineInEnabled: true,
        pickupEnabled: true,
        deliveryEnabled: true,
      },
      {
        branchId: narowal.id,
        menuItemId: item.id,
        isAvailable: true,
        priceOverride: null,
        dineInEnabled: true,
        pickupEnabled: true,
        deliveryEnabled: true,
      },
    ]);
  }

  // 5. Promotions
  await db.insert(promotionsTable).values([
    {
      code: "MOON15",
      title: "15% Off Signature Feast",
      description: "Enjoy 15% off online orders above Rs. 2,000 across both branches.",
      discountType: "percentage",
      discountValue: 15,
      minOrderAmount: 2000,
      maxDiscountAmount: 1000,
      branchId: null,
      isActive: true,
      usedCount: 12,
      usageLimit: 500,
    },
    {
      code: "WELCOME250",
      title: "Rs. 250 First Order Reward",
      description: "Instant Rs. 250 discount on orders over Rs. 1,500.",
      discountType: "fixed",
      discountValue: 250,
      minOrderAmount: 1500,
      maxDiscountAmount: null,
      branchId: null,
      isActive: true,
      usedCount: 8,
      usageLimit: 300,
    },
    {
      code: "NAROWAL10",
      title: "Jassar/Narowal Family Offer",
      description: "10% off at Moon Grill Family Restaurant — Jassar/Narowal.",
      discountType: "percentage",
      discountValue: 10,
      minOrderAmount: 1800,
      maxDiscountAmount: 750,
      branchId: narowal.id,
      isActive: true,
      usedCount: 5,
      usageLimit: 200,
    },
  ]);

  // 6. Tables
  const tables = await db
    .insert(restaurantTablesTable)
    .values([
      { branchId: zafarwal.id, name: "T-01", section: "Main Hall", capacity: 4, shape: "rectangle", status: "available", waiterName: "Bilal Ahmed" },
      { branchId: zafarwal.id, name: "T-02", section: "Main Hall", capacity: 4, shape: "square", status: "occupied", waiterName: "Bilal Ahmed" },
      { branchId: zafarwal.id, name: "F-01", section: "Family Cabin", capacity: 8, shape: "rectangle", status: "reserved", waiterName: "Usman Tariq" },
      { branchId: zafarwal.id, name: "F-02", section: "Family Cabin", capacity: 6, shape: "rectangle", status: "available", waiterName: "Usman Tariq" },
      { branchId: zafarwal.id, name: "R-01", section: "Open Courtyard", capacity: 6, shape: "round", status: "available", waiterName: "Hassan Ali" },
      { branchId: narowal.id, name: "N-01", section: "Grand Hall", capacity: 4, shape: "rectangle", status: "available", waiterName: "Salman Khan" },
      { branchId: narowal.id, name: "N-02", section: "Grand Hall", capacity: 6, shape: "rectangle", status: "occupied", waiterName: "Salman Khan" },
      { branchId: narowal.id, name: "VIP-01", section: "Family Lounge", capacity: 10, shape: "rectangle", status: "reserved", waiterName: "Ahsan Raza" },
      { branchId: narowal.id, name: "VIP-02", section: "Family Lounge", capacity: 8, shape: "rectangle", status: "available", waiterName: "Ahsan Raza" },
      { branchId: narowal.id, name: "RT-01", section: "Rooftop BBQ", capacity: 6, shape: "round", status: "cleaning", waiterName: "Zain Abbas" },
    ])
    .returning();

  // 7. Sample Reservations
  const today = new Date().toISOString().slice(0, 10);
  await db.insert(reservationsTable).values([
    {
      reservationCode: "MG-RES-8421",
      branchId: zafarwal.id,
      branchName: zafarwal.name,
      tableId: tables[2].id,
      tableName: tables[2].name,
      customerName: "Hamza Sulehri",
      customerPhone: "+92 300 7124490",
      customerEmail: "hamza@example.com",
      reservationDate: today,
      timeSlot: "08:00 PM",
      guestCount: 6,
      seatingPreference: "Family Cabin",
      specialRequest: "Birthday dinner — please arrange warm Turkish Kunafa at the end.",
      status: "confirmed",
    },
    {
      reservationCode: "MG-RES-8422",
      branchId: narowal.id,
      branchName: narowal.name,
      tableId: tables[7].id,
      tableName: tables[7].name,
      customerName: "Dr. Ayesha Mahmood",
      customerPhone: "+92 321 4459012",
      customerEmail: "ayesha@example.com",
      reservationDate: today,
      timeSlot: "07:30 PM",
      guestCount: 8,
      seatingPreference: "Family Lounge",
      specialRequest: "Quiet corner seating for family gathering.",
      status: "confirmed",
    },
    {
      reservationCode: "MG-RES-8423",
      branchId: zafarwal.id,
      branchName: zafarwal.name,
      tableId: null,
      tableName: null,
      customerName: "Saad Gujjar",
      customerPhone: "+92 333 9812304",
      customerEmail: null,
      reservationDate: today,
      timeSlot: "09:00 PM",
      guestCount: 4,
      seatingPreference: "Open Courtyard",
      specialRequest: "Live BBQ view if available.",
      status: "pending",
    },
  ]);

  // 8. Sample Orders (so Admin, Orders, KDS, and Dashboard are immediately rich!)
  const itemBySlug = Object.fromEntries(insertedItems.map((it) => [it.slug, it]));

  const [ord1] = await db
    .insert(ordersTable)
    .values({
      orderNumber: "MG-2612-1001",
      branchId: zafarwal.id,
      branchName: zafarwal.name,
      channel: "website",
      orderType: "delivery",
      status: "pending",
      paymentMethod: "bank_transfer",
      paymentStatus: "pending_verification",
      customerName: "Umer Farooq",
      customerPhone: "+92 302 6618902",
      customerEmail: "umer.f@example.com",
      deliveryAddress: "House 14, Street 3, Model Town, Zafarwal",
      deliveryZone: "Model Town & Tehsil Road",
      customerNotes: "Please send extra mint raita and keep karahi medium spicy.",
      couponCode: "WELCOME250",
      transactionRef: "MZN-88492014",
      estimatedMinutes: 35,
      subtotal: 5800,
      discountAmount: 250,
      taxAmount: 0,
      serviceChargeAmount: 0,
      deliveryFee: 200,
      grandTotal: 5750,
    })
    .returning();

  await db.insert(orderItemsTable).values([
    {
      orderId: ord1.id,
      menuItemId: itemBySlug["mutton-patyala-karahi"].id,
      itemName: "Mutton Patyala Karahi",
      variantName: "Full (1kg)",
      quantity: 1,
      unitPrice: 4650,
      lineTotal: 4650,
      specialInstructions: "Medium spice, extra ginger garnish",
      kitchenStation: "Karahi & Desi",
      addons: [{ addonOptionId: 2, groupName: "Spice Preference", optionName: "Medium Traditional", price: 0 }],
    },
    {
      orderId: ord1.id,
      menuItemId: itemBySlug["turkish-cheese-kunafa"].id,
      itemName: "Turkish Cheese Kunafa",
      variantName: "Individual Copper Pan",
      quantity: 1,
      unitPrice: 1150,
      lineTotal: 1150,
      specialInstructions: "Pack syrup separately",
      kitchenStation: "Drinks & Desserts",
      addons: [],
    },
  ]);

  const [ord2] = await db
    .insert(ordersTable)
    .values({
      orderNumber: "MG-2612-1002",
      branchId: narowal.id,
      branchName: narowal.name,
      channel: "website",
      orderType: "pickup",
      status: "preparing",
      paymentMethod: "qr_payment",
      paymentStatus: "verified",
      customerName: "Zainab Cheema",
      customerPhone: "+92 315 7732019",
      deliveryZone: null,
      pickupTime: "In 25 mins",
      customerNotes: "Will arrive at front desk.",
      transactionRef: "RAAST-9910482",
      paymentVerificationNote: "Verified on Raast Merchant portal",
      estimatedMinutes: 25,
      subtotal: 4340,
      discountAmount: 0,
      taxAmount: 0,
      serviceChargeAmount: 0,
      deliveryFee: 0,
      grandTotal: 4340,
    })
    .returning();

  await db.insert(orderItemsTable).values([
    {
      orderId: ord2.id,
      menuItemId: itemBySlug["sizzling-bbq-platter"].id,
      itemName: "Sizzling BBQ Platter",
      variantName: "Platter for 2",
      quantity: 1,
      unitPrice: 2450,
      lineTotal: 2450,
      specialInstructions: "Less char on malai boti",
      kitchenStation: "Grill",
      addons: [],
    },
    {
      orderId: ord2.id,
      menuItemId: itemBySlug["mushroom-steak"].id,
      itemName: "Mushroom Steak",
      variantName: "Chargrilled Chicken Steak",
      quantity: 1,
      unitPrice: 1890,
      lineTotal: 1890,
      specialInstructions: "Extra mushroom sauce on side",
      kitchenStation: "Grill",
      addons: [],
    },
  ]);

  const [ord3] = await db
    .insert(ordersTable)
    .values({
      orderNumber: "MG-2612-1003",
      branchId: zafarwal.id,
      branchName: zafarwal.name,
      channel: "pos",
      orderType: "dine_in",
      status: "completed",
      paymentMethod: "cash_at_restaurant",
      paymentStatus: "verified",
      customerName: "Walk-in Table T-02",
      customerPhone: "+92 300 0000000",
      tableNumber: "T-02",
      assignedStaff: "Bilal Ahmed",
      estimatedMinutes: 20,
      subtotal: 3940,
      discountAmount: 0,
      taxAmount: 0,
      serviceChargeAmount: 0,
      deliveryFee: 0,
      grandTotal: 3940,
    })
    .returning();

  await db.insert(orderItemsTable).values([
    {
      orderId: ord3.id,
      menuItemId: itemBySlug["moon-special-chicken-karahi"].id,
      itemName: "Moon Special Chicken Karahi",
      variantName: "Full (1kg)",
      quantity: 1,
      unitPrice: 2490,
      lineTotal: 2490,
      kitchenStation: "Karahi & Desi",
      addons: [],
    },
    {
      orderId: ord3.id,
      menuItemId: itemBySlug["moon-grill-signature-pizza"].id,
      itemName: "Moon Grill Signature Pizza",
      variantName: "Medium (10 inch)",
      quantity: 1,
      unitPrice: 1450,
      lineTotal: 1450,
      kitchenStation: "Fast Food",
      addons: [],
    },
  ]);

  // 9. Website Settings & CMS Content
  await db.insert(websiteSettingsTable).values({
    restaurantName: "Moon Grill",
    tagline: "Charcoal Heritage, Continental Craft & Family Hospitality",
    storyTitle: "Every Flame Tells a Family Story",
    storySubtitle: "Our Heritage",
    storyBody:
      "Born from a passion for authentic Punjabi hospitality and live-fire cooking, Moon Grill brings together the unmistakable aroma of hammered-copper karahis, sizzling cast-iron steaks, and warm Turkish cheese kunafa across Zafarwal and Jassar/Narowal. Every dish is cooked fresh to order using hand-selected local meats, pure spices, and uncompromising kitchen hygiene.",
    storyImageUrl: "/images/story-dining.jpg",
    specialDishTitle: "Mutton Patyala Karahi",
    specialDishSubtitle: "Chef's Signature Selection",
    specialDishDescription:
      "Slow-seared bone-in mutton finished in pure desi ghee with crushed black peppercorns, vine-ripened tomatoes, and fresh ginger ribbons — paired with flaky tandoori parathas straight from the clay oven.",
    specialDishImageUrl: "/images/dish-mutton-karahi.jpg",
    specialDishPrice: 2450,
    specialDishOriginalPrice: 2700,
    instagramUrl: "https://instagram.com/moongrillpk",
    facebookUrl: "https://facebook.com/moongrillpk",
    whatsappNumber: "+92 300 5421108",
    footerAbout:
      "Moon Grill serves Zafarwal and Jassar/Narowal with signature Desi Karahis, Continental Steaks, Live Charcoal BBQ, Stone-Baked Pizzas, and Turkish Kunafa — available for Dine-In, Takeaway, and Fast Delivery.",
    copyrightText: "© 2026 Moon Grill Restaurant & Family Dining. All Rights Reserved.",
  });

  await db.insert(heroSlidesTable).values([
    {
      eyebrow: "Traditional & Authentic",
      title: "Where Charcoal Fire Meets Royal Flavor",
      subtitle: "Experience Moon Grill's iconic Mutton Patyala Karahi, sizzling platters, and warm family hospitality in Zafarwal & Jassar/Narowal.",
      ctaLabel: "Explore Live Menu",
      ctaHref: "/menu",
      imageUrl: "/images/hero-karahi.jpg",
      sortOrder: 1,
      isActive: true,
    },
    {
      eyebrow: "Live Charcoal Grill",
      title: "Sizzling BBQ Platters & Prime Steaks",
      subtitle: "From smoky seekh kababs to cast-iron mushroom steaks — freshly seared over glowing embers for every table and doorstep.",
      ctaLabel: "Order Online Now",
      ctaHref: "/menu",
      imageUrl: "/images/hero-bbq.jpg",
      sortOrder: 2,
      isActive: true,
    },
    {
      eyebrow: "Crafted For Gatherings",
      title: "Reserve Your Family Table Tonight",
      subtitle: "Private family cabins, sunlit dining halls, and piping-hot Turkish Cheese Kunafa to crown every celebration.",
      ctaLabel: "Book a Table",
      ctaHref: "/reservations",
      imageUrl: "/images/hero-steak.jpg",
      sortOrder: 3,
      isActive: true,
    },
  ]);

  await db.insert(testimonialsTable).values([
    {
      customerName: "Chaudhry Salman Akram",
      roleOrBranch: "Moon Grill — Zafarwal",
      reviewText: "The Mutton Patyala Karahi and Turkish Kunafa are unmatched anywhere in the district. Ordering online for delivery was effortless and everything arrived piping hot.",
      rating: 5,
      isPublished: true,
    },
    {
      customerName: "Dr. Mahnoor Tariq",
      roleOrBranch: "Moon Grill Family Restaurant — Jassar/Narowal",
      reviewText: "Immaculate family dining environment, warm staff, and the Mushroom Steak rivals Lahore's finest restaurants. Our go-to spot for every family dinner.",
      rating: 5,
      isPublished: true,
    },
    {
      customerName: "Bilal Warraich",
      roleOrBranch: "Moon Grill — Zafarwal",
      reviewText: "Their Sizzling BBQ Platter for 4 fed our entire group generously. Being able to customize spice levels and upload our bank transfer receipt right at checkout saved so much time.",
      rating: 5,
      isPublished: true,
    },
    {
      customerName: "Sanaullah Bajwa",
      roleOrBranch: "Moon Grill Family Restaurant — Jassar/Narowal",
      reviewText: "Booked a family cabin online in 30 seconds — our table was ready on arrival and the Moon Special Chicken Karahi was phenomenal.",
      rating: 5,
      isPublished: true,
    },
  ]);

  await db.insert(restaurantEventsTable).values([
    {
      title: "Weekend Live Charcoal BBQ & Kunafa Nights",
      categoryLabel: "Weekly Highlight",
      eventDate: "Every Friday – Sunday, 7:00 PM",
      description: "Live copper-pan Turkish Cheese Kunafa station alongside fresh charcoal skewers across both Zafarwal and Narowal branches.",
      imageUrl: "/images/dish-kunafa.jpg",
    },
    {
      title: "Private Family Hi-Tea & Celebration Buffets",
      categoryLabel: "Family Dining",
      eventDate: "Bookings Open Daily",
      description: "Host birthdays, nikkah dinners, and corporate lunches in our private family lounges with bespoke karahi and grill menus.",
      imageUrl: "/images/story-dining.jpg",
    },
    {
      title: "Winter Seafood & Tawa Fish Festival",
      categoryLabel: "Seasonal Menu",
      eventDate: "Limited Season",
      description: "Crisp Special Finger Fish and iron-tawa spiced river fish served fresh with house tartar and mint chutneys.",
      imageUrl: "/images/dish-fish.jpg",
    },
  ]);

  logger.info("Moon Grill RMS seed completed successfully.");
}
