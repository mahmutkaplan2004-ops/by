export enum UserType {
  CUSTOMER = 'customer',
  REPRESENTATIVE = 'representative',
  ADMIN = 'admin',
}

export enum ProductSection {
  OFFERS = 'قسم العروضات',
  DRINKS = 'قسم المشروبات',
  SWEETS = 'قسم الحلويات',
  CORN_CHIPS = 'قسم الجبس والذرة',
  TRAVEL = 'قسم السفريات',
}

export type PriceVisibility = 'all' | 'hidden_customers' | 'hidden_reps' | 'hidden_all';

export interface Product {
  id: string;
  name: string;
  cartonPrice: number;
  originalCartonPrice?: number;
  section: ProductSection;
  imageUrl: string;
  allowHalfCarton: boolean;
  allowPack: boolean;
  packPrice?: number;
  isActive: boolean;
  displayOrder: number;
  priceVisibility: PriceVisibility;
  costPriceCarton?: number;
  costPricePack?: number;
}

export interface CartItem {
  productId: string;
  name: string;
  quantity: number;
  unit: 'carton' | 'half-carton' | 'pack';
  singlePrice: number;
  totalPrice: number;
  isPriceOverridden?: boolean;
  originalSinglePrice?: number;
  costPrice?: number; // Cost per single unit (carton, half, or pack) at time of order
}

export enum OrderStatus {
  PENDING = 'قيد المراجعة',
  DELIVERED = 'تم التوصيل',
  CANCELLED = 'ملغي',
}

export interface Order {
  id: string;
  user: { // The customer for whom the order is
    id: string;
    name: string; // This will be the store name
  };
  items: CartItem[];
  totalAmount: number;
  status: OrderStatus;
  timestamp: Date;
  notes?: string;
  placedBy?: { // The representative who placed the order
    id: string;
    name: string;
  };
}

export interface Representative {
  id: string;
  name: string;
  password: string;
  createdAt: Date;
  isActive: boolean; // Added for settings
}

export interface Customer {
    id: string;
    storeName: string;
    address: string;
    phoneNumber: string;
    createdAt: Date;
    accountType: 'guest' | 'permanent'; // New field for customer type
    password?: string; // New optional field for permanent accounts
    lastLoginAt?: Date;
    isActive: boolean; // Added for settings
}

export interface User {
  id: string;
  name: string;
  type: UserType;
  details?: Customer | Representative;
}


export interface Notification {
  id: string;
  message: string;
  timestamp: Date;
  targetAudience: 'all' | 'customers' | 'representatives' | 'permanent_customers' | 'guest_customers';
  duration: 'open' | '1h' | '12h' | '24h';
  expiresAt?: number;
  productOffer?: {
    productId: string;
    productName: string; // Added for display in notification details
    newPrice: number;
    oldPrice: number;
  }
}

export interface Message {
  id: string;
  userId: string; // The customer or rep this thread belongs to
  userName: string;
  sender: 'user' | 'admin';
  text?: string;
  imageUrl?: string;
  timestamp: Date;
}

export interface Payment {
  id: string;
  representativeId: string;
  representativeName: string;
  customerName: string;
  amount: number;
  notes: string;
  timestamp: Date;
  isRecorded: boolean;
}

export interface AppSettings {
  maintenanceMode: {
    guestCustomers: boolean;
    permanentCustomers: boolean;
    representatives: boolean;
  };
  disabledPages: {
    guestCustomers: boolean;
    permanentCustomers: boolean;
    representatives: boolean;
  }
}