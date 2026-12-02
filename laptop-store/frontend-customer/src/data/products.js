
const rawProducts = [
  [1, 'HP OmniBook 5 AI 16-AF1048TU BZ7Q9PA', 'HP', 26990000, 'Văn phòng', 'hp-omnibook-5.webp'],
  [2, 'MSI Cyborg 15 A13UC-2082VN', 'MSI', 29990000, 'Gaming', 'msi-cyborg-15.webp'],
  [3, 'ASUS VivoBook 14 X1407CA-LY008W', 'ASUS', 23590000, 'Văn phòng', 'asus-vivobook-14-x1407ca.webp'],
  [4, 'MacBook Neo 13 A18 Pro 2026 8GB/256GB', 'Apple', 18790000, 'Mỏng nhẹ', 'macbook-neo-13.webp'],
  [5, 'MSI Modern 15 F1MG-1225VN', 'MSI', 19790000, 'Văn phòng', 'msi-modern-15.webp'],
  [6, 'HP Victus 15-FA2451TX D17WPPA', 'HP', 30490000, 'Gaming', 'hp-victus-15-fa2451tx.webp'],
  [7, 'Acer Gaming Nitro ProPanel ANV15-52-50VA', 'Acer', 29990000, 'Gaming', 'acer-nitro-anv15.webp'],
  [8, 'Acer Gaming Aspire 7 A715-59G-59RD', 'Acer', 25990000, 'Gaming', 'acer-aspire-7.webp'],
  [9, 'Dell 14 DC14250 DC4C5386W', 'Dell', 26990000, 'Văn phòng', 'dell-14-dc14250.webp'],
  [10, 'ASUS TUF Gaming F16 FX607VJ-RL034W', 'ASUS', 22990000, 'Gaming', 'asus-tuf-f16.webp'],
  [11, 'MSI Katana 15 B13VEK-2440VN', 'MSI', 34490000, 'Gaming', 'msi-katana-15.webp'],
  [12, 'MacBook Air M5 13 2026 16GB/512GB', 'Apple', 35490000, 'Mỏng nhẹ', 'macbook-air-m5.webp'],
  [13, 'ASUS Vivobook 14 X1404VA-EB355W', 'ASUS', 22990000, 'Văn phòng', 'asus-vivobook-x1404va.webp'],
  [14, 'Acer Aspire Go 15 AI AG15-52P-52WT', 'Acer', 23490000, 'Văn phòng', 'acer-aspire-go-15.webp'],
  [15, 'Lenovo LOQ 15IRH11E 83Y9003VVN', 'Lenovo', 26990000, 'Gaming', 'lenovo-loq-15.webp'],
  [16, 'ASUS TUF Gaming A15 FA506NCG-HN329W', 'ASUS', 28990000, 'Gaming', 'asus-tuf-a15.webp'],
  [17, 'HP Victus 15-FA2731TX B85LNPA', 'HP', 27990000, 'Gaming', 'hp-victus-15-fa2731tx.webp'],
  [18, 'Lenovo IdeaPad Slim 3 14IPH11 83UQ003NVN', 'Lenovo', 24990000, 'Văn phòng', 'lenovo-ideapad-slim-3.webp'],
  [19, 'ASUS Zenbook 14 UX3405CA-ST1713W', 'ASUS', 30990000, 'Mỏng nhẹ', 'asus-zenbook-14.webp'],
  [20, 'Lenovo Legion 5 15IRX10 83LY00HRVN', 'Lenovo', 48990000, 'Gaming', 'lenovo-legion-5.webp'],
]

const specifications = {
  1: {
    cpu: 'Intel Core Ultra 5 225U',
    ram: '16GB LPDDR5X',
    ssd: '512GB PCIe SSD',
    screen: '16 inch WUXGA (1920 x 1200)',
    gpu: 'Intel Graphics',
    os: 'Windows 11 Home',
  },

  2: {
    cpu: 'Intel Core i7-13620H',
    ram: '16GB DDR5',
    ssd: '512GB NVMe PCIe Gen4',
    screen: '15.6 inch Full HD, 144Hz',
    gpu: 'NVIDIA GeForce RTX 3050 4GB',
    os: 'Windows 11 Home',
  },

  3: {
    cpu: 'Intel Core Ultra 5 225H',
    ram: '16GB DDR5',
    ssd: '512GB M.2 NVMe PCIe 4.0',
    screen: '14 inch WUXGA (1920 x 1200)',
    gpu: 'Intel Graphics',
    os: 'Windows 11 Home',
  },

  4: {
    cpu: 'Apple A18 Pro, CPU 6 lõi',
    ram: '8GB bộ nhớ thống nhất',
    ssd: '256GB SSD',
    screen: '13 inch Liquid Retina (2408 x 1506)',
    gpu: 'Apple GPU 5 lõi',
    os: 'macOS',
  },

  5: {
    cpu: 'Intel Core 5 120U',
    ram: '16GB DDR4 3200MHz',
    ssd: '512GB SSD',
    screen: '15.6 inch Full HD (1920 x 1080)',
    gpu: 'Intel Graphics',
    os: 'Windows 11 Home',
  },

  6: {
    cpu: 'Intel Core i5-13420H',
    ram: '16GB DDR5 5200MHz',
    ssd: '512GB PCIe SSD',
    screen: '15.6 inch Full HD, 144Hz',
    gpu: 'NVIDIA GeForce RTX 4050 6GB',
    os: 'Windows 11 Home',
  },

  7: {
    cpu: 'Intel Core 5 210H',
    ram: '16GB DDR5 5200MHz',
    ssd: '512GB PCIe NVMe SSD',
    screen: '15.6 inch Full HD, 180Hz',
    gpu: 'NVIDIA GeForce RTX 3050 6GB',
    os: 'Windows 11 Home',
  },

  8: {
    cpu: 'Intel Core 5 210H',
    ram: '16GB DDR4 3200MHz',
    ssd: '512GB PCIe NVMe SSD',
    screen: '15.6 inch Full HD, 144Hz',
    gpu: 'NVIDIA GeForce RTX 3050 4GB',
    os: 'Windows 11 Home',
  },

  9: {
    cpu: 'Intel Core 5 120U',
    ram: '16GB DDR5 5200MHz',
    ssd: '512GB M.2 PCIe NVMe',
    screen: '14 inch FHD+ (1920 x 1200), 60Hz',
    gpu: 'Intel Graphics',
    os: 'Windows 11 Home',
  },

  10: {
    cpu: 'Intel Core 5 210H',
    ram: '16GB DDR4 3200MHz',
    ssd: '512GB PCIe 4.0 NVMe',
    screen: '16 inch WUXGA (1920 x 1200), 144Hz',
    gpu: 'NVIDIA GeForce RTX 3050 6GB',
    os: 'Windows 11 Home',
  },

  11: {
    cpu: 'Intel Core i7-13620H',
    ram: '16GB DDR5 5200MHz',
    ssd: '1TB NVMe PCIe Gen4',
    screen: '15.6 inch Full HD, 144Hz',
    gpu: 'NVIDIA GeForce RTX 4050 6GB',
    os: 'Windows 11 Home',
  },

  12: {
    cpu: 'Apple M5, CPU 10 lõi',
    ram: '16GB bộ nhớ thống nhất',
    ssd: '512GB SSD',
    screen: '13.6 inch Liquid Retina (2560 x 1664)',
    gpu: 'Apple GPU 8 lõi',
    os: 'macOS',
  },

  13: {
    cpu: 'Intel Core 7 150U',
    ram: '16GB DDR5',
    ssd: '512GB M.2 NVMe PCIe 4.0',
    screen: '14 inch Full HD (1920 x 1080)',
    gpu: 'Intel Graphics',
    os: 'Windows 11 Home',
  },

  14: {
    cpu: 'Intel Core Ultra 5 115U',
    ram: '16GB DDR5 5600MHz',
    ssd: '512GB PCIe NVMe SSD',
    screen: '15.6 inch Full HD (1920 x 1080)',
    gpu: 'Intel Graphics',
    os: 'Windows 11 Home',
  },

  15: {
    cpu: 'Intel Core 5 205H',
    ram: '8GB DDR5 5200MHz',
    ssd: '512GB PCIe 4.0 SSD',
    screen: '15.3 inch WUXGA (1920 x 1200), 165Hz',
    gpu: 'NVIDIA GeForce RTX 3050 6GB',
    os: 'Windows 11 Home',
  },

  16: {
    cpu: 'AMD Ryzen 7 8845HS',
    ram: '16GB DDR5 5600MHz',
    ssd: '512GB PCIe 4.0 NVMe',
    screen: '15.6 inch Full HD, 144Hz',
    gpu: 'NVIDIA GeForce RTX 3050 4GB',
    os: 'Windows 11 Home',
  },

  17: {
    cpu: 'Intel Core i5-13420H',
    ram: '16GB DDR4 3200MHz',
    ssd: '512GB PCIe SSD',
    screen: '15.6 inch Full HD (1920 x 1080)',
    gpu: 'NVIDIA GeForce RTX 3050 6GB',
    os: 'Windows 11 Home',
  },

  18: {
    cpu: 'Intel Core Ultra 5 322',
    ram: '16GB DDR5 5600MHz',
    ssd: '512GB M.2 PCIe 4.0 NVMe',
    screen: '14 inch WUXGA (1920 x 1200)',
    gpu: 'Intel Graphics',
    os: 'Windows 11 Home',
  },

  19: {
    cpu: 'Intel Core Ultra 5 225H',
    ram: '16GB LPDDR5X',
    ssd: '512GB M.2 NVMe PCIe 4.0',
    screen: '14 inch OLED 3K (2880 x 1800), 120Hz',
    gpu: 'Intel Arc Graphics',
    os: 'Windows 11 Home',
  },

  20: {
    cpu: 'Intel Core i7-13650HX',
    ram: '16GB DDR5 4800MHz',
    ssd: '512GB PCIe 4.0 NVMe',
    screen: '15.3 inch WUXGA (1920 x 1200)',
    gpu: 'NVIDIA GeForce RTX 5050 8GB',
    os: 'Windows 11 Home',
  },
}

export const products = rawProducts.map(
  ([id, name, brand, price, type, filename]) => ({
    id,
    name,
    brand,
    price,
    type,
    image: `/images/${filename}`,
    specs: specifications[id],
  })
)
