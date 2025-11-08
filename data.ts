import { Product, ProductSection, Representative, Customer, Order, OrderStatus, Notification, Message, Payment } from './types';

export const mockProducts: Product[] = [
  { id: 'p5', name: 'عصير برتقال', cartonPrice: 90, section: ProductSection.OFFERS, imageUrl: 'https://picsum.photos/seed/juice/300/200', allowHalfCarton: true, allowPack: false, isActive: true, displayOrder: 0, priceVisibility: 'all', costPriceCarton: 75 },
  { id: 'p1', name: 'بيبسي عائلي', cartonPrice: 120, section: ProductSection.DRINKS, imageUrl: 'https://picsum.photos/seed/pepsi/300/200', allowHalfCarton: true, allowPack: true, packPrice: 25, isActive: true, displayOrder: 1, priceVisibility: 'all', costPriceCarton: 100, costPricePack: 20 },
  { id: 'p2', name: 'مياه غازية', cartonPrice: 80, section: ProductSection.DRINKS, imageUrl: 'https://picsum.photos/seed/water/300/200', allowHalfCarton: false, allowPack: false, isActive: true, displayOrder: 2, priceVisibility: 'all', costPriceCarton: 65 },
  { id: 'p3', name: 'شوكولاتة جلاكسي', cartonPrice: 240, section: ProductSection.SWEETS, imageUrl: 'https://picsum.photos/seed/galaxy/300/200', allowHalfCarton: true, allowPack: true, packPrice: 20, isActive: true, displayOrder: 3, priceVisibility: 'all', costPriceCarton: 210, costPricePack: 17 },
  { id: 'p6', name: 'بسكويت أوريو', cartonPrice: 180, section: ProductSection.SWEETS, imageUrl: 'https://picsum.photos/seed/oreo/300/200', allowHalfCarton: true, allowPack: true, packPrice: 18, isActive: true, displayOrder: 5, priceVisibility: 'all', costPriceCarton: 150, costPricePack: 15 },
  { id: 'p4', name: 'شيبس ليز', cartonPrice: 150, section: ProductSection.CORN_CHIPS, imageUrl: 'https://picsum.photos/seed/lays/300/200', allowHalfCarton: false, allowPack: true, packPrice: 15, isActive: true, displayOrder: 4, priceVisibility: 'all', costPriceCarton: 125, costPricePack: 12 },
  { id: 'p7', name: 'ذرة محمصة', cartonPrice: 100, section: ProductSection.CORN_CHIPS, imageUrl: 'https://picsum.photos/seed/corn/300/200', allowHalfCarton: false, allowPack: false, isActive: true, displayOrder: 6, priceVisibility: 'all', costPriceCarton: 80 },
  { id: 'p8', name: 'حقيبة سفر', cartonPrice: 500, section: ProductSection.TRAVEL, imageUrl: 'https://picsum.photos/seed/bag/300/200', allowHalfCarton: false, allowPack: false, isActive: true, displayOrder: 7, priceVisibility: 'all', costPriceCarton: 420 },
];

export const mockRepresentatives: Representative[] = [
    { id: 'rep1', name: 'mustafa', password: '123', createdAt: new Date(Date.now() - 86400000 * 20), isActive: true },
    { id: 'rep2', name: 'mohammed', password: '456', createdAt: new Date(Date.now() - 86400000 * 15), isActive: true },
];

export const mockCustomers: Customer[] = [
    { id: 'cust1', storeName: 'ماركت النور', address: 'بغداد - المنصور', phoneNumber: '07701234567', createdAt: new Date(Date.now() - 86400000 * 5), accountType: 'permanent', password: '111', isActive: true, lastLoginAt: new Date(Date.now() - 86400000 * 1) },
    { id: 'cust2', storeName: 'أسواق الخير', address: 'البصرة - العشار', phoneNumber: '07807654321', createdAt: new Date(Date.now() - 86400000 * 10), accountType: 'permanent', password: '222', isActive: true, lastLoginAt: new Date(Date.now() - 86400000 * 3) },
    { id: 'guest1', storeName: 'ماركت السرعة', address: 'النجف - حي السلام', phoneNumber: '07901112233', createdAt: new Date(Date.now() - 86400000 * 3), accountType: 'guest', isActive: true, lastLoginAt: new Date(Date.now() - 86400000 * 0.5) }
];

export const mockOrders: Order[] = [
    {
        id: 'ord1',
        user: { id: 'cust1', name: 'ماركت النور' },
        items: [
            { productId: 'p1', name: 'بيبسي عائلي', quantity: 2, unit: 'carton', singlePrice: 120, totalPrice: 240, costPrice: 100 },
            { productId: 'p4', name: 'شيبس ليز', quantity: 5, unit: 'pack', singlePrice: 15, totalPrice: 75, costPrice: 12 },
        ],
        totalAmount: 315,
        status: OrderStatus.DELIVERED,
        timestamp: new Date(Date.now() - 86400000 * 2), // 2 days ago
        placedBy: { id: 'rep1', name: 'mustafa' },
    },
    {
        id: 'ord2',
        user: { id: 'cust2', name: 'أسواق الخير' },
        items: [
            { productId: 'p3', name: 'شوكولاتة جلاكسي', quantity: 1, unit: 'carton', singlePrice: 240, totalPrice: 240, costPrice: 210 },
        ],
        totalAmount: 240,
        status: OrderStatus.PENDING,
        timestamp: new Date(Date.now() - 86400000), // 1 day ago
    },
    {
        id: 'ord3',
        user: { id: 'guest1', name: 'ماركت السرعة' },
        items: [
            { productId: 'p5', name: 'عصير برتقال', quantity: 3, unit: 'half-carton', singlePrice: 45, totalPrice: 135, costPrice: 37.5 },
        ],
        totalAmount: 135,
        status: OrderStatus.PENDING,
        timestamp: new Date(Date.now() - 86400000 * 0.5), // half day ago
    }
];

export const mockNotifications: Notification[] = [
    { id: 'notif1', message: 'عرض جديد: خصم 10% على قسم المشروبات!', timestamp: new Date(), targetAudience: 'all', duration: 'open' },
    { id: 'notif2', message: 'توصيل الطلبات سيتأخر اليوم بسبب الازدحام.', timestamp: new Date(Date.now() - 3600000), targetAudience: 'customers', duration: 'open' },
    { id: 'notif3', message: 'عرض خاص على بيبسي عائلي بسعر 100 دينار للكرتون!', timestamp: new Date(Date.now() - 7200000), targetAudience: 'permanent_customers', duration: 'open', productOffer: { productId: 'p1', productName: 'بيبسي عائلي', newPrice: 100, oldPrice: 120 } }
];

export const mockMessages: Message[] = [
    { id: 'msg1', userId: 'cust1', userName: 'ماركت النور', sender: 'user', text: 'السلام عليكم، متى يصل طلبي؟', timestamp: new Date(Date.now() - 7200000) },
    { id: 'msg2', userId: 'cust1', userName: 'ماركت النور', sender: 'admin', text: 'وعليكم السلام، سيصل خلال ساعة إن شاء الله.', timestamp: new Date(Date.now() - 7100000) },
    { id: 'msg3', userId: 'cust2', userName: 'أسواق الخير', sender: 'user', text: 'هل يوجد لديكم منتج x؟', timestamp: new Date(Date.now() - 3600000) },
    { id: 'msg4', userId: 'rep1', userName: 'mustafa', sender: 'user', text: 'تم تسليم طلبية ماركت النور.', timestamp: new Date(Date.now() - 1800000) },
    { id: 'msg5', userId: 'guest1', userName: 'ماركت السرعة', sender: 'user', text: 'أريد معرفة حالة طلبي الأخير.', timestamp: new Date(Date.now() - 500000) },
];

export const mockPayments: Payment[] = [
    { id: 'pay1', representativeId: 'rep1', representativeName: 'mustafa', customerName: 'ماركت النور', amount: 500, notes: 'دفعة من الحساب', timestamp: new Date(), isRecorded: false },
    { id: 'pay2', representativeId: 'rep1', representativeName: 'mustafa', customerName: 'أسواق الخير', amount: 250, notes: 'دفعة سريعة', timestamp: new Date(Date.now() - 86400000 * 5), isRecorded: true }
];