import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import JSZip from 'jszip';
import { Product, Order, Representative, Customer, Notification, ProductSection, OrderStatus, Message, Payment, CartItem, PriceVisibility, UserType, AppSettings } from '../types';
import { PlusIcon, PencilIcon, TrashIcon, PowerIcon, EyeIcon, EyeOffIcon, BoxIcon, LogoutIcon, SearchIcon, ChevronDownIcon, ChartBarIcon, MenuIcon, XCircleIcon, ShoppingCartIcon, UsersIcon, CurrencyDollarIcon, ChatBubbleIcon, PaperClipIcon, CircleStackIcon, BackIcon, NotificationIcon, ArrowUpTrayIcon, ArrowDownTrayIcon, ChartPieIcon, Cog6ToothIcon, CalendarIcon, GripVerticalIcon, CheckCircleIcon } from './Icons';

type View = 'dashboard' | 'products' | 'orders' | 'customers' | 'representatives' | 'payments' | 'conversations' | 'notifications' | 'reports' | 'data' | 'settings';
type CustomerTypeFilter = 'all' | 'permanent' | 'guest';
type ProductStatusFilter = 'all' | 'active' | 'inactive';
type OrderSourceFilter = 'all' | 'permanent' | 'guest' | 'representative';

// ========== Re-usable components ==========
const Modal: React.FC<{ children: React.ReactNode; onClose: () => void; title: string; size?: 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' }> = ({ children, onClose, title, size = '2xl' }) => {
    const modalRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
                onClose();
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [onClose]);

    const sizeClasses = {
        'md': 'max-w-md', 'lg': 'max-w-lg', 'xl': 'max-w-xl', '2xl': 'max-w-2xl',
        '3xl': 'max-w-3xl', '4xl': 'max-w-4xl', '5xl': 'max-w-5xl'
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
            <div ref={modalRef} className={`w-full ${sizeClasses[size]} bg-gray-800 rounded-2xl shadow-xl flex flex-col animate-bounce-in max-h-[90vh]`}>
                 <div className="p-4 bg-gray-700 border-b border-gray-600 flex justify-between items-center flex-shrink-0">
                    <h2 className="text-xl font-bold text-white">{title}</h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-200 text-3xl leading-none">&times;</button>
                </div>
                <div className="p-6 overflow-y-auto">
                    {children}
                </div>
            </div>
        </div>
    );
};

const ConfirmationModal: React.FC<{
  isOpen: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onClose: () => void;
  confirmText?: string;
  confirmColor?: string;
}> = ({ isOpen, title, message, onConfirm, onClose, confirmText = 'نعم، حذف', confirmColor = 'bg-red-600 hover:bg-red-700' }) => {
  if (!isOpen) return null;
  return (
    <Modal title={title} onClose={onClose} size="md">
      <p className="text-gray-200 mb-6">{message}</p>
      <div className="flex justify-end space-x-2 rtl:space-x-reverse">
        <button onClick={onClose} className="px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700">لا</button>
        <button onClick={onConfirm} className={`px-6 py-2 text-white rounded-lg ${confirmColor}`}>{confirmText}</button>
      </div>
    </Modal>
  );
};

// ========== VIEW PROPS INTERFACE ==========
interface AdminDashboardProps {
  products: Product[];
  orders: Order[];
  representatives: Representative[];
  customers: Customer[];
  payments: Payment[];
  messages: Message[];
  notifications: Notification[];
  settings: AppSettings;
  newOrdersCount: number;
  onLogout: () => void;
  onAddProduct: (product: Omit<Product, 'id' | 'originalCartonPrice' | 'displayOrder'>, imageFile: File | null) => void;
  onUpdateProduct: (product: Product, imageFile: File | null) => void;
  onDeleteProduct: (productId: string) => void;
  onToggleProductStatus: (id: string, currentStatus: boolean) => void;
  onReorderProduct: (draggedProductId: string, targetProductId: string | null, targetSection: ProductSection) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onUpdateOrderItems: (orderId: string, items: CartItem[], totalAmount: number) => void;
  onDeleteOrder: (orderId: string) => void;
  onShowErrorMessage: (message: string, error?: any) => void;
  onUpdateCustomer: (customer: Customer) => void;
  onDeleteCustomer: (customerId: string) => void;
  onAddRepresentative: (rep: Omit<Representative, 'id' | 'createdAt'>) => void;
  onUpdateRepresentative: (rep: Representative) => void;
  onDeleteRepresentative: (repId: string) => void;
  onUpdatePayment: (payment: Payment) => void;
  onDeletePayment: (paymentId: string) => void;
  onSendMessage: (text?: string, imageUrl?: string, userId?: string, userName?: string) => void;
  onDeleteConversation: (userId: string) => void;
  onSendNotification: (notification: Omit<Notification, 'id' | 'timestamp' | 'expiresAt'>) => void;
  onDeleteNotification: (notificationId: string) => void;
  onImportProducts: (products: Product[]) => Promise<boolean>;
  onShowSuccessMessage: (message: string) => void;
  onUpdateSettings: (settings: AppSettings) => void;
}


// ========== VIEW-SPECIFIC COMPONENTS ==========

const ProductModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onSave: (product: any, imageFile: File | null) => void;
  productToEdit?: Product | null;
}> = ({ isOpen, onClose, onSave, productToEdit }) => {
    const initialProductState = {
        name: '',
        cartonPrice: '' as number | '',
        section: ProductSection.DRINKS,
        imageUrl: '',
        allowHalfCarton: false,
        allowPack: false,
        packPrice: '' as number | '',
        isActive: true,
        priceVisibility: 'all' as PriceVisibility,
        costPriceCarton: '' as number | '',
        costPricePack: '' as number | ''
    };

    const [product, setProduct] = useState(initialProductState);
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);

    useEffect(() => {
        if (productToEdit) {
            setProduct({ ...productToEdit, cartonPrice: productToEdit.cartonPrice, packPrice: productToEdit.packPrice ?? '', costPriceCarton: productToEdit.costPriceCarton ?? '', costPricePack: productToEdit.costPricePack ?? '' });
            setImagePreview(productToEdit.imageUrl);
        } else {
            setProduct(initialProductState);
            setImagePreview(null);
        }
        setImageFile(null);
    }, [productToEdit, isOpen]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value, type } = e.target;
        if (type === 'checkbox') {
            setProduct({ ...product, [name]: (e.target as HTMLInputElement).checked });
        } else if (type === 'number') {
            setProduct({ ...product, [name]: value === '' ? '' : Number(value) });
        }
        else {
            setProduct({ ...product, [name]: value });
        }
    };
    
    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setImageFile(file);
            setImagePreview(URL.createObjectURL(file));
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave({ ...product, cartonPrice: Number(product.cartonPrice), packPrice: Number(product.packPrice), costPriceCarton: Number(product.costPriceCarton), costPricePack: Number(product.costPricePack) }, imageFile);
        onClose();
    };

    if (!isOpen) return null;

    return (
        <Modal title={productToEdit ? "تعديل المنتج" : "إضافة منتج جديد"} onClose={onClose}>
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-gray-200">اسم المنتج</label>
                    <input type="text" name="name" value={product.name} onChange={handleChange} className="mt-1 block w-full border border-gray-600 rounded-md shadow-sm py-2 px-3 bg-gray-700 text-white focus:outline-none focus:ring-amber-500 focus:border-amber-500" required autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-200">سعر البيع</label>
                        <input type="number" name="cartonPrice" value={product.cartonPrice} onChange={handleChange} placeholder="سعر الكرتون" className="mt-1 block w-full border border-gray-600 rounded-md shadow-sm py-2 px-3 bg-gray-700 text-white" required autoComplete="off" />
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-gray-200">سعر الشراء</label>
                        <input type="number" name="costPriceCarton" value={product.costPriceCarton} onChange={handleChange} placeholder="تكلفة الكرتون" className="mt-1 block w-full border border-gray-600 rounded-md shadow-sm py-2 px-3 bg-gray-700 text-white" autoComplete="off" />
                    </div>
                </div>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-200">القسم</label>
                        <select name="section" value={product.section} onChange={handleChange} className="mt-1 block w-full border border-gray-600 rounded-md shadow-sm py-2 px-3 bg-gray-700 text-white">
                            {Object.values(ProductSection).map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-200">صورة المنتج</label>
                    <input type="file" accept="image/*" onChange={handleImageChange} className="mt-1 block w-full text-sm text-gray-300 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-amber-900 file:text-amber-200 hover:file:bg-amber-800"/>
                    {imagePreview && <img src={imagePreview} alt="Preview" className="mt-2 h-24 w-24 object-cover rounded-md" />}
                </div>
                 <div className="flex items-start space-x-4 rtl:space-x-reverse">
                    <div className="flex items-center">
                        <input id="allowHalfCarton" name="allowHalfCarton" type="checkbox" checked={product.allowHalfCarton} onChange={handleChange} className="h-4 w-4 text-amber-600 border-gray-500 rounded bg-gray-700" />
                        <label htmlFor="allowHalfCarton" className="ml-2 rtl:mr-2 block text-sm text-gray-100">السماح بنصف كرتون</label>
                    </div>
                    <div className="flex items-center">
                        <input id="allowPack" name="allowPack" type="checkbox" checked={product.allowPack} onChange={handleChange} className="h-4 w-4 text-amber-600 border-gray-500 rounded bg-gray-700" />
                        <label htmlFor="allowPack" className="ml-2 rtl:mr-2 block text-sm text-gray-100">السماح بالباكيت</label>
                    </div>
                </div>

                {product.allowPack && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-200">سعر بيع الباكيت</label>
                            <input type="number" name="packPrice" value={product.packPrice} onChange={handleChange} className="mt-1 block w-full border border-gray-600 rounded-md shadow-sm py-2 px-3 bg-gray-700 text-white" autoComplete="off" />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-200">سعر شراء الباكيت</label>
                            <input type="number" name="costPricePack" value={product.costPricePack} onChange={handleChange} className="mt-1 block w-full border border-gray-600 rounded-md shadow-sm py-2 px-3 bg-gray-700 text-white" autoComplete="off" />
                        </div>
                    </div>
                )}
                 <div>
                    <label className="block text-sm font-medium text-gray-200">رؤية السعر</label>
                    <select name="priceVisibility" value={product.priceVisibility} onChange={handleChange} className="mt-1 block w-full border border-gray-600 rounded-md shadow-sm py-2 px-3 bg-gray-700 text-white">
                        <option value="all">الكل</option>
                        <option value="hidden_customers">إخفاء عن الزبائن</option>
                        <option value="hidden_reps">إخفاء عن المناديب</option>
                        <option value="hidden_all">إخفاء عن الكل</option>
                    </select>
                </div>

                <div className="flex justify-end space-x-2 rtl:space-x-reverse pt-2">
                    <button type="button" onClick={onClose} className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700">إلغاء</button>
                    <button type="submit" className="bg-amber-600 text-white px-4 py-2 rounded-md hover:bg-amber-700">حفظ</button>
                </div>
            </form>
        </Modal>
    );
};

const InvoiceContent: React.FC<{ order: Order, customer: Customer | undefined }> = ({ order, customer }) => {
    const translateUnit = (unit: CartItem['unit']): string => {
        switch (unit) {
            case 'carton': return 'كرتون';
            case 'half-carton': return 'نصف كرتون';
            case 'pack': return 'باكيت';
            default: return unit;
        }
    };
    
    return (
        <div className="p-2 text-gray-100" id={`invoice-${order.id}`}>
            <div className="text-center mb-6">
                <h1 className="text-3xl font-bold text-amber-500">مكتب القبلان</h1>
                <p className="text-gray-400">فاتورة طلب</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6 p-4 bg-gray-700 rounded-lg">
                <div>
                    <h3 className="font-bold text-white mb-2 border-b border-gray-600 pb-1">معلومات الفاتورة</h3>
                    <p><strong>رقم الفاتورة:</strong> #{order.id.slice(0, 8)}</p>
                    <p><strong>التاريخ:</strong> {new Date(order.timestamp).toLocaleString('ar-EG', { dateStyle: 'long', timeStyle: 'short' })}</p>
                    <p><strong>الحالة:</strong> {order.status}</p>
                </div>
                <div>
                    <h3 className="font-bold text-white mb-2 border-b border-gray-600 pb-1">معلومات الزبون</h3>
                    {customer ? (
                        <>
                            <p><strong>اسم الماركت:</strong> {customer.storeName}</p>
                            <p><strong>العنوان:</strong> {customer.address}</p>
                            <p><strong>الهاتف:</strong> {customer.phoneNumber}</p>
                        </>
                    ) : (
                        <p>زبون غير محدد</p>
                    )}
                    {order.placedBy && <p><strong>بواسطة المندوب:</strong> {order.placedBy.name}</p>}
                </div>
            </div>

            <div className="overflow-x-auto">
                <table className="w-full text-right">
                    <thead className="bg-gray-700">
                        <tr>
                            <th className="p-2">الصنف</th>
                            <th className="p-2 text-center">الوحدة</th>
                            <th className="p-2 text-center">الكمية</th>
                            <th className="p-2 text-left">سعر المفرد</th>
                            <th className="p-2 text-left">الإجمالي</th>
                        </tr>
                    </thead>
                    <tbody>
                        {order.items.map((item, index) => (
                            <tr key={index} className="border-b border-gray-700 bg-gray-800">
                                <td className="p-2">{item.name}{item.isPriceOverridden && <span className="text-xs text-blue-400"> (سعر خاص)</span>}</td>
                                <td className="p-2 text-center">{translateUnit(item.unit)}</td>
                                <td className="p-2 text-center">{item.quantity.toLocaleString()}</td>
                                <td className="p-2 text-left">{item.singlePrice.toLocaleString()} د.ع</td>
                                <td className="p-2 text-left font-semibold">{item.totalPrice.toLocaleString()} د.ع</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="flex justify-end mt-6">
                <div className="bg-gray-700 p-4 rounded-lg">
                    <p className="text-lg font-bold">المجموع الكلي: <span className="text-green-500">{order.totalAmount.toLocaleString()} د.ع</span></p>
                </div>
            </div>
            
            {order.notes && (
                <div className="mt-4 p-4 bg-yellow-900/30 rounded-lg">
                    <h4 className="font-bold mb-1 text-yellow-200">ملاحظات:</h4>
                    <p className="text-gray-200 whitespace-pre-wrap">{order.notes}</p>
                </div>
            )}
        </div>
    );
};


const InvoiceModal: React.FC<{ 
  order: Order; 
  customer: Customer | undefined; 
  onClose: () => void;
}> = ({ order, customer, onClose }) => {
    return (
        <Modal title={`فاتورة #${order.id.slice(0, 8)}`} onClose={onClose} size="3xl">
            <InvoiceContent order={order} customer={customer} />
        </Modal>
    );
};

const OrderEditModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    onSave: (orderId: string, items: CartItem[], totalAmount: number) => void;
    orderToEdit: Order;
    products: Product[];
}> = ({ isOpen, onClose, onSave, orderToEdit, products }) => {
    const [items, setItems] = useState<CartItem[]>([]);
    const [productSearch, setProductSearch] = useState('');
    const [showSearchResults, setShowSearchResults] = useState(false);
    const searchRef = useRef<HTMLDivElement>(null);
    const translateUnit = (unit: CartItem['unit']): string => {
        switch (unit) {
            case 'carton': return 'كرتون';
            case 'half-carton': return 'نصف كرتون';
            case 'pack': return 'باكيت';
            default: return unit;
        }
    };

    useEffect(() => {
        if (orderToEdit) {
            setItems(JSON.parse(JSON.stringify(orderToEdit.items))); // Deep copy
        }
    }, [orderToEdit]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
                setShowSearchResults(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const totalAmount = useMemo(() => items.reduce((sum, item) => sum + (item.totalPrice || 0), 0), [items]);

    const handleItemChange = (index: number, field: keyof CartItem, value: string | number) => {
        const newItems = [...items];
        const item = { ...newItems[index] };
        (item as any)[field] = value;
        
        if (field === 'quantity' || field === 'singlePrice') {
            item.totalPrice = (item.quantity || 0) * (item.singlePrice || 0);
        }
        
        newItems[index] = item;
        setItems(newItems);
    };

    const handleRemoveItem = (index: number) => {
        setItems(items.filter((_, i) => i !== index));
    };

    const handleAddProduct = (product: Product) => {
        if (!product) return;
        
        const newItem: CartItem = {
            productId: product.id,
            name: product.name,
            quantity: 1,
            unit: 'carton',
            singlePrice: product.cartonPrice,
            totalPrice: product.cartonPrice,
            costPrice: product.costPriceCarton // Assume carton cost when adding from product list
        };
        setItems([...items, newItem]);
        setProductSearch('');
        setShowSearchResults(false);
    };
    
    const handleSubmit = () => {
        onSave(orderToEdit.id, items, totalAmount);
        onClose();
    };
    
    const availableProducts = useMemo(() => {
        if (productSearch.trim() === '') return [];
        return products.filter(p => p.isActive && p.name.toLowerCase().includes(productSearch.toLowerCase()));
    }, [products, productSearch]);

    if (!isOpen) return null;

    return (
        <Modal title={`تعديل الفاتورة #${orderToEdit.id.slice(0, 8)}`} onClose={onClose} size="4xl">
            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 text-gray-100">
                {items.map((item, index) => (
                    <div key={index} className="grid grid-cols-12 gap-2 items-center border-b border-gray-700 pb-2">
                        <div className="col-span-12 sm:col-span-4 font-semibold">{item.name}</div>
                        <div className="col-span-3 sm:col-span-2">
                            <input type="number" value={item.quantity} onChange={(e) => handleItemChange(index, 'quantity', Number(e.target.value))} className="w-full p-1 border border-gray-600 rounded bg-gray-700 text-white" autoComplete="off" />
                        </div>
                         <div className="col-span-4 sm:col-span-2">
                            <select value={item.unit} onChange={(e) => handleItemChange(index, 'unit', e.target.value)} className="w-full p-1 border border-gray-600 rounded bg-gray-700 text-white">
                                <option value="carton">{translateUnit('carton')}</option>
                                <option value="half-carton">{translateUnit('half-carton')}</option>
                                <option value="pack">{translateUnit('pack')}</option>
                            </select>
                        </div>
                        <div className="col-span-3 sm:col-span-2">
                             <input type="number" value={item.singlePrice} onChange={(e) => handleItemChange(index, 'singlePrice', Number(e.target.value))} className="w-full p-1 border border-gray-600 rounded bg-gray-700 text-white" autoComplete="off" />
                        </div>
                        <div className="col-span-1 text-center font-mono text-sm hidden sm:block">{item.totalPrice.toLocaleString()}</div>
                        <div className="col-span-2 sm:col-span-1 text-center">
                            <button onClick={() => handleRemoveItem(index)} className="text-red-500 hover:text-red-300 p-1"><TrashIcon className="w-5 h-5" /></button>
                        </div>
                    </div>
                ))}
            </div>
            <div className="border-t border-gray-700 pt-4 mt-4">
                <div className="relative" ref={searchRef}>
                    <label htmlFor="productSearch" className="block text-sm font-medium text-gray-200 mb-1">إضافة منتج عبر البحث</label>
                    <div className="relative">
                         <SearchIcon className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"/>
                         <input 
                            id="productSearch"
                            type="search" 
                            placeholder="ابحث بالاسم لإضافة للفاتورة..."
                            value={productSearch}
                            onChange={(e) => setProductSearch(e.target.value)}
                            onFocus={() => setShowSearchResults(true)}
                            className="w-full p-2 pr-10 border border-gray-600 rounded-md bg-gray-700 text-white placeholder-gray-400"
                            autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false"
                        />
                    </div>
                    {showSearchResults && productSearch.length > 0 && (
                        <div className="absolute z-10 w-full bg-gray-800 border border-gray-600 rounded-md mt-1 max-h-60 overflow-y-auto shadow-lg">
                            {availableProducts.length > 0 ? (
                                <ul>
                                    {availableProducts.map(p => (
                                         <li key={p.id} onClick={() => handleAddProduct(p)} className="p-3 hover:bg-amber-900 cursor-pointer flex justify-between items-center border-b border-gray-700 last:border-b-0">
                                            <div>
                                                <p className="font-semibold text-white">{p.name}</p>
                                                <p className="text-xs text-gray-400">{p.section}</p>
                                            </div>
                                            <span className="text-sm text-green-500 font-mono">{p.cartonPrice.toLocaleString()} د.ع</span>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="p-3 text-gray-400 text-center">لا توجد نتائج</p>
                            )}
                        </div>
                    )}
                </div>
                <div className="text-right text-xl font-bold mt-4 text-white">المجموع: {totalAmount.toLocaleString()} د.ع</div>
            </div>
            <div className="flex justify-end space-x-2 rtl:space-x-reverse pt-4 mt-4 border-t border-gray-700">
                <button type="button" onClick={onClose} className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700">إلغاء</button>
                <button type="button" onClick={handleSubmit} className="bg-amber-600 text-white px-4 py-2 rounded-md hover:bg-amber-700">حفظ التعديلات</button>
            </div>
        </Modal>
    );
};


// ===================================
// ========== VIEW COMPONENTS ==========
// ===================================

const DashboardView: React.FC<{
    products: Product[],
    orders: Order[],
    customers: Customer[],
    representatives: Representative[],
    payments: Payment[],
    onNavigate: (view: View, filter?: any) => void;
    onOpenRepOrdersModal: () => void;
}> = ({ products, orders, customers, representatives, payments, onNavigate, onOpenRepOrdersModal }) => {
    const stats = useMemo(() => ({
        products: {
            total: products.length,
            active: products.filter(p => p.isActive).length,
            inactive: products.filter(p => !p.isActive).length,
        },
        orders: {
            total: orders.length,
            guest: orders.filter(o => {
                const customer = customers.find(c => c.id === o.user.id);
                return customer?.accountType === 'guest';
            }).length,
            permanent: orders.filter(o => {
                const customer = customers.find(c => c.id === o.user.id);
                return customer?.accountType === 'permanent' && !o.placedBy;
            }).length,
            rep: orders.filter(o => !!o.placedBy).length,
        },
        customers: {
            total: customers.length,
            permanent: customers.filter(c => c.accountType === 'permanent').length,
            guest: customers.filter(c => c.accountType === 'guest').length,
        },
        representatives: representatives.length,
        payments: payments.length,
    }), [products, orders, customers, representatives, payments]);

    const StatCard: React.FC<{ title: string; value: number; icon: React.ReactNode; onClick?: () => void; }> = ({ title, value, icon, onClick }) => (
        <button onClick={onClick} className="w-full text-right bg-gray-800 p-4 rounded-lg shadow hover:shadow-xl hover:bg-gray-700 transition-all transform hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-gray-900">
            <div className="flex justify-between items-center text-white">
                <div>
                    <p className="text-sm text-gray-400">{title}</p>
                    <p className="text-3xl font-bold">{value.toLocaleString()}</p>
                </div>
                <div className="text-amber-500">{icon}</div>
            </div>
        </button>
    );

    return (
        <div className="p-4 sm:p-6 space-y-6">
            <div>
                <h3 className="text-xl font-bold text-white mb-3">المنتجات</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard title="مجموع المنتجات" value={stats.products.total} icon={<BoxIcon className="w-8 h-8"/>} onClick={() => onNavigate('products', { status: 'all' })} />
                    <StatCard title="المنتجات النشطة" value={stats.products.active} icon={<PowerIcon className="w-8 h-8 text-green-500"/>} onClick={() => onNavigate('products', { status: 'active' })} />
                    <StatCard title="المنتجات الغير نشطة" value={stats.products.inactive} icon={<PowerIcon className="w-8 h-8 text-red-500"/>} onClick={() => onNavigate('products', { status: 'inactive' })} />
                </div>
            </div>
            <div>
                <h3 className="text-xl font-bold text-white mb-3">الطلبات</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard title="مجموع الطلبات" value={stats.orders.total} icon={<ShoppingCartIcon className="w-8 h-8"/>} onClick={() => onNavigate('orders', { source: 'all' })} />
                    <StatCard title="طلبات الزبائن السريعين" value={stats.orders.guest} icon={<UsersIcon className="w-8 h-8"/>} onClick={() => onNavigate('orders', { source: 'guest' })} />
                    <StatCard title="طلبات الزبائن الثابتين" value={stats.orders.permanent} icon={<UsersIcon className="w-8 h-8"/>} onClick={() => onNavigate('orders', { source: 'permanent' })} />
                    <StatCard title="طلبات المناديب" value={stats.orders.rep} icon={<UsersIcon className="w-8 h-8"/>} onClick={onOpenRepOrdersModal} />
                </div>
            </div>
             <div>
                <h3 className="text-xl font-bold text-white mb-3">الزبائن والمناديب</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard title="مجموع الزبائن" value={stats.customers.total} icon={<UsersIcon className="w-8 h-8"/>} onClick={() => onNavigate('customers', { type: 'all' })} />
                    <StatCard title="الزبائن السريعين" value={stats.customers.guest} icon={<UsersIcon className="w-8 h-8"/>} onClick={() => onNavigate('customers', { type: 'guest' })} />
                    <StatCard title="الزبائن الثابتين" value={stats.customers.permanent} icon={<UsersIcon className="w-8 h-8"/>} onClick={() => onNavigate('customers', { type: 'permanent' })} />
                     <StatCard title="مجموع المناديب" value={stats.representatives} icon={<UsersIcon className="w-8 h-8"/>} onClick={() => onNavigate('representatives')} />
                </div>
            </div>
             <div>
                <h3 className="text-xl font-bold text-white mb-3">المالية</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard title="مجموع التسديدات" value={stats.payments} icon={<CurrencyDollarIcon className="w-8 h-8"/>} onClick={() => onNavigate('payments')} />
                </div>
            </div>
        </div>
    );
};

const ProductsView: React.FC<{
    products: Product[];
    initialFilter: ProductStatusFilter;
    onAddProduct: (product: any, imageFile: File | null) => void;
    onUpdateProduct: (product: Product, imageFile: File | null) => void;
    onDeleteProduct: (id: string) => void;
    onToggleProductStatus: (id: string, currentStatus: boolean) => void;
    onReorderProduct: (draggedProductId: string, targetProductId: string | null, targetSection: ProductSection) => void;
}> = ({ products, initialFilter, onAddProduct, onUpdateProduct, onDeleteProduct, onToggleProductStatus, onReorderProduct }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [productToEdit, setProductToEdit] = useState<Product | null>(null);
    const [productToDelete, setProductToDelete] = useState<Product | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState<ProductStatusFilter>(initialFilter);
    const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
    const [draggedProductId, setDraggedProductId] = useState<string | null>(null);

    useEffect(() => {
        setStatusFilter(initialFilter);
    }, [initialFilter]);

    const handleAddClick = () => {
        setProductToEdit(null);
        setIsModalOpen(true);
    };

    const handleEditClick = (product: Product) => {
        setProductToEdit(product);
        setIsModalOpen(true);
    };

    const handleDeleteConfirm = () => {
        if (productToDelete) {
            onDeleteProduct(productToDelete.id);
            setProductToDelete(null);
        }
    };

    const toggleSection = (sectionName: string) => {
        setCollapsedSections(prev => ({ ...prev, [sectionName]: !prev[sectionName] }));
    };

    const groupedProducts = useMemo(() => {
        const filtered = products
            .filter(p => statusFilter === 'all' || (statusFilter === 'active' ? p.isActive : !p.isActive))
            .filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase()));

        return Object.values(ProductSection).reduce((acc, section) => {
            const sectionProducts = filtered.filter(p => p.section === section).sort((a,b) => a.displayOrder - b.displayOrder);
            if (sectionProducts.length > 0) {
              acc[section] = sectionProducts;
            }
            return acc;
        }, {} as Record<ProductSection, Product[]>);
    }, [products, searchTerm, statusFilter]);
    
    const handleDragStart = (e: React.DragEvent, productId: string) => {
        setDraggedProductId(productId);
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
    };

    const handleDrop = (e: React.DragEvent, targetProductId: string | null, targetSection: ProductSection) => {
        e.preventDefault();
        e.stopPropagation();
        if (draggedProductId && draggedProductId !== targetProductId) {
            onReorderProduct(draggedProductId, targetProductId, targetSection);
        }
        setDraggedProductId(null);
    };

    const ProductRow: React.FC<{ product: Product }> = ({ product }) => {
        const getVisibilityText = (visibility: PriceVisibility) => {
            switch(visibility) {
                case 'hidden_customers': return 'مخفي عن الزبائن';
                case 'hidden_reps': return 'مخفي عن المناديب';
                case 'hidden_all': return 'مخفي عن الكل';
                default: return null;
            }
        };

        const visibilityText = getVisibilityText(product.priceVisibility);

        return (
            <div 
                draggable 
                onDragStart={(e) => handleDragStart(e, product.id)} 
                onDragOver={handleDragOver} 
                onDrop={(e) => handleDrop(e, product.id, product.section)}
                className="flex items-center bg-gray-800 p-2 rounded-lg shadow-sm mb-2 transition-all duration-200 cursor-grab"
            >
                <GripVerticalIcon className="w-5 h-5 text-gray-500 mr-2 flex-shrink-0" />
                <img src={product.imageUrl} alt={product.name} className="w-12 h-12 sm:w-16 sm:h-16 object-cover rounded-md mx-2 flex-shrink-0" />
                <div className="flex-grow min-w-0">
                    <p className="font-semibold text-sm sm:text-base truncate text-white">{product.name}</p>
                    <div className="flex items-center space-x-2 rtl:space-x-reverse text-xs sm:text-sm text-gray-400 flex-wrap">
                        <span>بيع: <span className="font-mono text-green-500">{product.cartonPrice.toLocaleString()}</span></span>
                        {product.costPriceCarton != null && <span>شراء: <span className="font-mono text-red-500">{product.costPriceCarton.toLocaleString()}</span></span>}
                        {visibilityText && (
                            <div className="flex items-center text-yellow-400" title={visibilityText}>
                                <EyeOffIcon className="w-4 h-4 ml-1 rtl:ml-0 rtl:mr-1" />
                                <span className="hidden sm:inline">{visibilityText}</span>
                            </div>
                        )}
                    </div>
                </div>
                <div className="flex items-center space-x-1 rtl:space-x-reverse ml-2 rtl:mr-2">
                     <button onClick={() => onToggleProductStatus(product.id, product.isActive)} className={`p-2 rounded-full ${product.isActive ? 'text-green-500 hover:bg-green-900/30' : 'text-gray-400 hover:bg-gray-700'}`} title={product.isActive ? "فعال" : "غير فعال"}>
                        <PowerIcon className="w-5 h-5"/>
                    </button>
                    <button onClick={() => handleEditClick(product)} className="p-2 text-blue-500 hover:bg-blue-900/30 rounded-full">
                        <PencilIcon className="w-5 h-5"/>
                    </button>
                    <button onClick={() => setProductToDelete(product)} className="p-2 text-red-500 hover:bg-red-900/30 rounded-full">
                        <TrashIcon className="w-5 h-5"/>
                    </button>
                </div>
            </div>
        );
    };

    return (
        <div className="p-4 sm:p-6">
            <ProductModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onSave={productToEdit ? onUpdateProduct : onAddProduct} productToEdit={productToEdit} />
            <ConfirmationModal
                isOpen={!!productToDelete}
                title="تأكيد الحذف"
                message={`هل أنت متأكد من رغبتك في حذف المنتج "${productToDelete?.name}"؟`}
                onConfirm={handleDeleteConfirm}
                onClose={() => setProductToDelete(null)}
            />
            <div className="flex flex-col sm:flex-row justify-between items-center mb-4 gap-4">
                <div className="flex items-center gap-2 bg-gray-700 p-1 rounded-lg">
                    <button onClick={() => setStatusFilter('all')} className={`px-4 py-1.5 text-sm rounded-md ${statusFilter === 'all' ? 'bg-amber-500 text-white' : 'text-gray-200'}`}>الكل</button>
                    <button onClick={() => setStatusFilter('active')} className={`px-4 py-1.5 text-sm rounded-md ${statusFilter === 'active' ? 'bg-amber-500 text-white' : 'text-gray-200'}`}>النشطة</button>
                    <button onClick={() => setStatusFilter('inactive')} className={`px-4 py-1.5 text-sm rounded-md ${statusFilter === 'inactive' ? 'bg-amber-500 text-white' : 'text-gray-200'}`}>الغير نشطة</button>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                    <div className="relative flex-grow">
                        <SearchIcon className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"/>
                        <input type="text" placeholder="ابحث بالاسم..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full p-2 pr-10 border border-gray-600 rounded-lg bg-gray-700 text-white placeholder-gray-400" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false" />
                    </div>
                    <button onClick={handleAddClick} className="bg-amber-600 text-white p-2 rounded-lg hover:bg-amber-700 flex-shrink-0"><PlusIcon className="w-6 h-6"/></button>
                </div>
            </div>
            <div className="space-y-4">
                {Object.keys(groupedProducts).length > 0 ? Object.entries(groupedProducts).map(([section, productsInSection]) => (
                    <div key={section} className="bg-gray-700 rounded-lg p-3">
                        <button 
                            onClick={() => toggleSection(section)} 
                            onDragOver={handleDragOver}
                            onDrop={(e) => handleDrop(e, null, section as ProductSection)}
                            className="w-full flex justify-between items-center text-lg font-bold p-2 mb-2 text-white"
                        >
                            <span>{section} ({(productsInSection as Product[]).length})</span>
                            <ChevronDownIcon className={`w-6 h-6 text-gray-400 transition-transform ${collapsedSections[section] ? 'rotate-180' : ''}`} />
                        </button>
                        {!collapsedSections[section] && (
                            <div className="space-y-1">
                                {(productsInSection as Product[]).map(product => <ProductRow key={product.id} product={product} />)}
                            </div>
                        )}
                    </div>
                )) : <p className="text-center text-gray-400 py-8">لا توجد منتجات تطابق الفلتر المحدد.</p>}
            </div>
        </div>
    );
};


const OrdersView: React.FC<{ 
    orders: Order[], 
    customers: Customer[],
    initialFilter: { source: OrderSourceFilter, repId?: string };
    onUpdateOrderStatus: (id: string, status: OrderStatus) => void,
    onDeleteOrder: (id: string) => void,
    onUpdateOrderItems: (orderId: string, items: CartItem[], totalAmount: number) => void,
    products: Product[];
}> = ({ orders, customers, initialFilter, onUpdateOrderStatus, onDeleteOrder, onUpdateOrderItems, products }) => {
    const [filter, setFilter] = useState<OrderStatus | 'all'>('all');
    const [sourceFilter, setSourceFilter] = useState<OrderSourceFilter>(initialFilter.source);
    const [repFilterId, setRepFilterId] = useState<string | undefined>(initialFilter.repId);
    const [dateRange, setDateRange] = useState<{ start: Date | null, end: Date | null }>({ start: null, end: null });
    const [orderToView, setOrderToView] = useState<Order | null>(null);
    const [orderToEdit, setOrderToEdit] = useState<Order | null>(null);
    const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const ordersPerPage = 10;

    useEffect(() => {
        setSourceFilter(initialFilter.source);
        setRepFilterId(initialFilter.repId);
    }, [initialFilter]);

    const setDateFilter = (preset: 'all' | 'today' | 'yesterday' | 'this_week' | 'this_month' | 'this_year') => {
        if (preset === 'all') {
            setDateRange({ start: null, end: null });
            return;
        }
        const now = new Date();
        now.setHours(0,0,0,0);
        let start = new Date(now);
        let end = new Date(now);
        end.setHours(23, 59, 59, 999);

        switch(preset) {
            case 'today': break;
            case 'yesterday':
                start.setDate(start.getDate() - 1);
                end.setDate(end.getDate() - 1);
                break;
            case 'this_week':
                start.setDate(start.getDate() - (start.getDay() + 6) % 7);
                end.setDate(start.getDate() + 6);
                end.setHours(23, 59, 59, 999);
                break;
            case 'this_month':
                start = new Date(now.getFullYear(), now.getMonth(), 1);
                end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
                end.setHours(23, 59, 59, 999);
                break;
            case 'this_year':
                 start = new Date(now.getFullYear(), 0, 1);
                 end = new Date(now.getFullYear(), 11, 31);
                 end.setHours(23, 59, 59, 999);
                break;
        }
        setDateRange({ start, end });
    };

    const getCustomerById = useCallback((id: string) => customers.find(c => c.id === id), [customers]);

    const filteredOrders = useMemo(() => {
        return orders
            .filter(o => filter === 'all' || o.status === filter)
            .filter(o => {
                if (!dateRange.start || !dateRange.end) return true;
                const orderDate = new Date(o.timestamp);
                return orderDate >= dateRange.start && orderDate <= dateRange.end;
            })
            .filter(o => 
                o.user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                o.id.toLowerCase().includes(searchTerm.toLowerCase())
            )
            .filter(o => {
                if (sourceFilter === 'all') return true;
                const customer = getCustomerById(o.user.id);
                if (sourceFilter === 'representative') return !!o.placedBy && (!repFilterId || o.placedBy.id === repFilterId);
                if (sourceFilter === 'guest') return !o.placedBy && customer?.accountType === 'guest';
                if (sourceFilter === 'permanent') return !o.placedBy && customer?.accountType === 'permanent';
                return true;
            })
            .sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }, [orders, filter, dateRange, searchTerm, sourceFilter, getCustomerById, repFilterId]);

    const paginatedOrders = useMemo(() => {
        const startIndex = (currentPage - 1) * ordersPerPage;
        return filteredOrders.slice(startIndex, startIndex + ordersPerPage);
    }, [filteredOrders, currentPage, ordersPerPage]);

    const totalPages = Math.ceil(filteredOrders.length / ordersPerPage);

    const statusColors: Record<OrderStatus, string> = {
        [OrderStatus.PENDING]: 'bg-yellow-800 text-yellow-100',
        [OrderStatus.DELIVERED]: 'bg-green-800 text-green-100',
        [OrderStatus.CANCELLED]: 'bg-red-800 text-red-100',
    };

    return (
        <div className="p-4 sm:p-6">
            {orderToView && <InvoiceModal order={orderToView} customer={getCustomerById(orderToView.user.id)} onClose={() => setOrderToView(null)} />}
            {orderToEdit && <OrderEditModal isOpen={!!orderToEdit} onClose={() => setOrderToEdit(null)} onSave={onUpdateOrderItems} orderToEdit={orderToEdit} products={products} />}
            <ConfirmationModal isOpen={!!orderToDelete} title="تأكيد حذف الطلب" message={`هل أنت متأكد من حذف الطلب #${orderToDelete?.id.slice(0, 8)}؟`} onClose={() => setOrderToDelete(null)} onConfirm={() => { if(orderToDelete) onDeleteOrder(orderToDelete.id); setOrderToDelete(null); }} />

            <h2 className="text-2xl font-bold mb-4 text-white">إدارة الطلبات</h2>
            <div className="bg-gray-800 p-4 rounded-lg shadow-sm mb-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                     <div className="relative col-span-full lg:col-span-1">
                        <SearchIcon className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"/>
                        <input type="text" placeholder="ابحث بالاسم أو الرقم..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full p-2 pr-10 border border-gray-600 rounded-lg bg-gray-700 text-white placeholder-gray-400" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false" />
                    </div>
                     <div className="col-span-full lg:col-span-3">
                        <div className="flex flex-wrap items-center gap-2">
                           <select value={filter} onChange={e => setFilter(e.target.value as any)} className="p-2 border border-gray-600 rounded-lg bg-gray-700 text-white">
                                <option value="all">كل الحالات</option>
                                {Object.values(OrderStatus).map(s => <option key={s} value={s}>{s}</option>)}
                           </select>
                           <button onClick={() => setDateFilter('all')} className="px-3 py-2 text-sm bg-gray-600 text-white rounded-lg hover:bg-gray-700">جميع الأوقات</button>
                           <button onClick={() => setDateFilter('today')} className="px-3 py-2 text-sm bg-gray-600 text-white rounded-lg hover:bg-gray-700">اليوم</button>
                           <button onClick={() => setDateFilter('yesterday')} className="px-3 py-2 text-sm bg-gray-600 text-white rounded-lg hover:bg-gray-700">الأمس</button>
                           <button onClick={() => setDateFilter('this_week')} className="px-3 py-2 text-sm bg-gray-600 text-white rounded-lg hover:bg-gray-700">هذا الأسبوع</button>
                           <button onClick={() => setDateFilter('this_month')} className="px-3 py-2 text-sm bg-gray-600 text-white rounded-lg hover:bg-gray-700">هذا الشهر</button>
                           <input type="date" value={dateRange.start ? dateRange.start.toISOString().split('T')[0] : ''} onChange={e => setDateRange({start: e.target.valueAsDate, end: dateRange.end})} className="p-2 border border-gray-600 rounded-lg bg-gray-700 text-white" />
                           <input type="date" value={dateRange.end ? dateRange.end.toISOString().split('T')[0] : ''} onChange={e => setDateRange({start: dateRange.start, end: e.target.valueAsDate})} className="p-2 border border-gray-600 rounded-lg bg-gray-700 text-white" />
                        </div>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-gray-700">
                    <span className="font-semibold text-gray-200">تصنيف حسب المصدر:</span>
                    <button onClick={() => setSourceFilter('all')} className={`px-3 py-1 text-sm rounded-lg ${sourceFilter === 'all' ? 'bg-amber-500 text-white' : 'bg-gray-600 text-white hover:bg-gray-700'}`}>الكل</button>
                    <button onClick={() => setSourceFilter('permanent')} className={`px-3 py-1 text-sm rounded-lg ${sourceFilter === 'permanent' ? 'bg-amber-500 text-white' : 'bg-gray-600 text-white hover:bg-gray-700'}`}>الزبائن الثابتين</button>
                    <button onClick={() => setSourceFilter('guest')} className={`px-3 py-1 text-sm rounded-lg ${sourceFilter === 'guest' ? 'bg-amber-500 text-white' : 'bg-gray-600 text-white hover:bg-gray-700'}`}>الزبائن السريعين</button>
                    <button onClick={() => setSourceFilter('representative')} className={`px-3 py-1 text-sm rounded-lg ${sourceFilter === 'representative' ? 'bg-amber-500 text-white' : 'bg-gray-600 text-white hover:bg-gray-700'}`}>المندوبين</button>
                </div>
            </div>
            <div className="bg-gray-800 rounded-lg shadow-sm overflow-hidden">
                <div className="overflow-x-auto hidden md:block">
                     <table className="w-full text-right text-gray-100">
                        <thead className="bg-gray-700">
                            <tr>
                                <th className="p-3">رقم الطلب</th>
                                <th className="p-3">الزبون</th>
                                <th className="p-3">المندوب</th>
                                <th className="p-3">التاريخ</th>
                                <th className="p-3">المجموع</th>
                                <th className="p-3 text-center">الحالة</th>
                                <th className="p-3 text-center">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedOrders.map(order => (
                                <tr key={order.id} className="border-b border-gray-700 last:border-b-0">
                                    <td className="p-3 font-mono text-sm">#{order.id.slice(0, 8)}</td>
                                    <td className="p-3">{order.user.name}</td>
                                    <td className="p-3">{order.placedBy?.name || '-'}</td>
                                    <td className="p-3">{new Date(order.timestamp).toLocaleDateString()}</td>
                                    <td className="p-3 font-semibold">{order.totalAmount.toLocaleString()} د.ع</td>
                                    <td className="p-3 text-center">
                                        <select
                                            value={order.status}
                                            onChange={(e) => onUpdateOrderStatus(order.id, e.target.value as OrderStatus)}
                                            className={`px-2 py-1 text-xs rounded-full border-transparent focus:ring-2 focus:ring-offset-1 focus:outline-none ${statusColors[order.status]} bg-gray-700`}
                                        >
                                            {Object.values(OrderStatus).map(status => (
                                                <option key={status} value={status}>{status}</option>
                                            ))}
                                        </select>
                                    </td>
                                    <td className="p-3 text-center flex justify-center items-center space-x-1 rtl:space-x-reverse">
                                        <button onClick={() => setOrderToView(order)} className="p-2 text-gray-400 hover:bg-gray-700 rounded-full" title="عرض الفاتورة"><EyeIcon className="w-5 h-5" /></button>
                                        <button onClick={() => setOrderToEdit(order)} className="p-2 text-blue-400 hover:bg-blue-900/30 rounded-full" title="تعديل"><PencilIcon className="w-5 h-5" /></button>
                                        <button onClick={() => setOrderToDelete(order)} className="p-2 text-red-400 hover:bg-red-900/30 rounded-full" title="حذف"><TrashIcon className="w-5 h-5" /></button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Mobile Card View */}
                <div className="md:hidden space-y-3 p-3 bg-gray-900">
                    {paginatedOrders.map(order => (
                        <div key={order.id} className="bg-gray-800 rounded-lg shadow p-4 space-y-3 text-gray-100">
                            <div className="flex justify-between items-start">
                                <div>
                                    <p className="font-bold">{order.user.name}</p>
                                    <p className="text-sm text-gray-400 font-mono">#{order.id.slice(0,8)}</p>
                                </div>
                                <select
                                    value={order.status}
                                    onChange={(e) => onUpdateOrderStatus(order.id, e.target.value as OrderStatus)}
                                    onClick={(e) => e.stopPropagation()} // Prevent card from expanding/collapsing
                                    className={`px-2 py-1 text-xs rounded-full border-transparent focus:ring-2 focus:ring-offset-1 focus:outline-none ${statusColors[order.status]} bg-gray-700`}
                                >
                                    {Object.values(OrderStatus).map(status => (
                                        <option key={status} value={status}>{status}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="text-sm text-gray-300">
                                <p>التاريخ: {new Date(order.timestamp).toLocaleDateString()}</p>
                                {order.placedBy && <p>المندوب: {order.placedBy.name}</p>}
                            </div>
                            <div className="flex justify-between items-center border-t border-gray-700 pt-3 mt-3">
                               <p className="font-semibold text-lg">{order.totalAmount.toLocaleString()} د.ع</p>
                               <div className="flex items-center space-x-1 rtl:space-x-reverse">
                                   <button onClick={() => setOrderToView(order)} className="p-2 text-gray-400 hover:bg-gray-700 rounded-full" title="عرض الفاتورة"><EyeIcon className="w-5 h-5" /></button>
                                   <button onClick={() => setOrderToEdit(order)} className="p-2 text-blue-400 hover:bg-blue-900/30 rounded-full" title="تعديل"><PencilIcon className="w-5 h-5" /></button>
                                   <button onClick={() => setOrderToDelete(order)} className="p-2 text-red-400 hover:bg-red-900/30 rounded-full" title="حذف"><TrashIcon className="w-5 h-5" /></button>
                               </div>
                            </div>
                        </div>
                    ))}
                </div>

                {totalPages > 1 && (
                     <div className="p-4 flex justify-center items-center space-x-2 rtl:space-x-reverse text-gray-100">
                        <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="px-3 py-1 bg-gray-600 rounded disabled:opacity-50 hover:bg-gray-700">السابق</button>
                        <span>صفحة {currentPage} من {totalPages}</span>
                        <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="px-3 py-1 bg-gray-600 rounded disabled:opacity-50 hover:bg-gray-700">التالي</button>
                    </div>
                )}
            </div>
        </div>
    );
};

const PaymentDetailsContent: React.FC<{ payment: Payment }> = ({ payment }) => (
    <div className="space-y-3 p-2 text-gray-100">
        <p><strong>المندوب:</strong> {payment.representativeName}</p>
        <p><strong>الزبون:</strong> {payment.customerName}</p>
        <p><strong>المبلغ:</strong> <span className="font-bold text-green-500">{payment.amount.toLocaleString()} د.ع</span></p>
        <p><strong>التاريخ:</strong> {new Date(payment.timestamp).toLocaleString('ar-EG', { dateStyle: 'long', timeStyle: 'short' })}</p>
        {payment.notes && <p><strong>ملاحظات:</strong> <span className="whitespace-pre-wrap">{payment.notes}</span></p>}
    </div>
);

const CustomersView: React.FC<{ 
    customers: Customer[],
    orders: Order[],
    payments: Payment[],
    initialFilter: CustomerTypeFilter,
    onNavigate: (view: View, filter?: any) => void;
    onUpdateCustomer: (customer: Customer) => void,
    onDeleteCustomer: (customerId: string) => void
}> = ({ customers, orders, payments, initialFilter, onNavigate, onUpdateCustomer, onDeleteCustomer }) => {
    const [filter, setFilter] = useState<CustomerTypeFilter>(initialFilter);
    const [searchTerm, setSearchTerm] = useState('');
    const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
    const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
    const [showPassword, setShowPassword] = useState(false);
    const [activityCustomer, setActivityCustomer] = useState<Customer | null>(null);

     useEffect(() => {
        setFilter(initialFilter);
    }, [initialFilter]);

    const filteredCustomers = useMemo(() => {
        return customers
            .filter(c => filter === 'all' || c.accountType === filter)
            .filter(c => 
                c.storeName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                c.phoneNumber.includes(searchTerm)
            )
            .sort((a,b) => b.createdAt.getTime() - a.createdAt.getTime());
    }, [customers, filter, searchTerm]);

    const CustomerEditModal = () => {
        const [customerData, setCustomerData] = useState<Customer | null>(editingCustomer);
        if (!customerData) return null;

        const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            setCustomerData({ ...customerData, [e.target.name]: e.target.value });
        };
        const handleToggleActive = () => {
            setCustomerData(prev => prev ? { ...prev, isActive: !prev.isActive } : null);
        };
        const handleSubmit = (e: React.FormEvent) => {
            e.preventDefault();
            onUpdateCustomer(customerData);
            setEditingCustomer(null);
        };

        return (
            <Modal title={`تعديل الزبون: ${customerData.storeName}`} onClose={() => setEditingCustomer(null)} size="lg">
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-200">اسم الماركت</label>
                        <input type="text" name="storeName" value={customerData.storeName} onChange={handleChange} className="w-full p-2 border border-gray-600 rounded bg-gray-700 text-white" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false" />
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-gray-200">العنوان</label>
                        <textarea name="address" value={customerData.address} onChange={handleChange} className="w-full p-2 border border-gray-600 rounded bg-gray-700 text-white" rows={2} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false" />
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-gray-200">رقم الهاتف</label>
                        <input type="tel" name="phoneNumber" value={customerData.phoneNumber} onChange={handleChange} className="w-full p-2 border border-gray-600 rounded bg-gray-700 text-white" autoComplete="off" />
                    </div>
                    {customerData.accountType === 'permanent' && (
                        <div>
                            <label className="block text-sm font-medium text-gray-200">الرمز السري</label>
                            <div className="relative">
                                <input type={showPassword ? 'text' : 'password'} name="password" value={customerData.password || ''} onChange={handleChange} className="w-full p-2 border border-gray-600 rounded pr-10 bg-gray-700 text-white" autoComplete="new-password" />
                                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 left-0 px-3 flex items-center text-gray-400">
                                    {showPassword ? <EyeOffIcon className="w-5 h-5"/> : <EyeIcon className="w-5 h-5"/>}
                                </button>
                            </div>
                        </div>
                    )}
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                        <input
                            id="customerActive"
                            type="checkbox"
                            checked={customerData.isActive}
                            onChange={handleToggleActive}
                            className="h-4 w-4 text-amber-600 border-gray-500 rounded bg-gray-700"
                        />
                        <label htmlFor="customerActive" className="text-sm text-gray-100">حساب نشط</label>
                    </div>
                    <div className="flex justify-end space-x-2 rtl:space-x-reverse pt-2">
                         <button type="button" onClick={() => setEditingCustomer(null)} className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700">إلغاء</button>
                         <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">حفظ</button>
                    </div>
                </form>
            </Modal>
        );
    };
    
     const CustomerActivityModal = () => {
        const [view, setView] = useState<'list' | 'order' | 'payment'>('list');
        const [selectedItem, setSelectedItem] = useState<Order | Payment | null>(null);

        useEffect(() => {
            setView('list');
            setSelectedItem(null);
        }, [activityCustomer]);

        if (!activityCustomer) return null;

        const handleBackToList = () => {
            setView('list');
            setSelectedItem(null);
        };

        const handleSelectActivity = (item: Order | Payment, type: 'order' | 'payment') => {
            setSelectedItem(item);
            setView(type);
        };
        
        if (view === 'order' && selectedItem && 'items' in selectedItem) {
            const order = selectedItem;
            return (
                <Modal title={`فاتورة #${order.id.slice(0, 8)} - ${order.user.name}`} onClose={() => setActivityCustomer(null)} size="3xl">
                     <button onClick={handleBackToList} className="mb-4 flex items-center text-blue-500 font-semibold hover:text-blue-400">
                        <BackIcon className="w-5 h-5 transform rotate-180 ml-2" /> رجوع إلى قائمة الحركة
                    </button>
                    <InvoiceContent order={order} customer={activityCustomer} />
                </Modal>
            );
        }
    
        if (view === 'payment' && selectedItem && 'amount' in selectedItem) {
            const payment = selectedItem;
            return (
                 <Modal title={`تفاصيل التسديد #${payment.id.slice(0, 8)}`} onClose={() => setActivityCustomer(null)} size="lg">
                    <button onClick={handleBackToList} className="mb-4 flex items-center text-blue-500 font-semibold hover:text-blue-400">
                        <BackIcon className="w-5 h-5 transform rotate-180 ml-2" /> رجوع إلى قائمة الحركة
                    </button>
                    <PaymentDetailsContent payment={payment} />
                </Modal>
            );
        }

        const customerOrders = orders.filter(o => o.user.id === activityCustomer.id).sort((a,b) => b.timestamp.getTime() - a.timestamp.getTime());
        const customerPayments = payments.filter(p => p.customerName === activityCustomer.storeName).sort((a,b) => b.timestamp.getTime() - a.timestamp.getTime());;
        
        const combinedActivity = [
            ...customerOrders.map(o => ({ type: 'order' as const, data: o, timestamp: o.timestamp })),
            ...customerPayments.map(p => ({ type: 'payment' as const, data: p, timestamp: p.timestamp }))
        ].sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

        return (
            <Modal title={`حركة الزبون: ${activityCustomer.storeName}`} onClose={() => setActivityCustomer(null)} size="3xl">
                <div className="max-h-[70vh] overflow-y-auto space-y-2">
                    {combinedActivity.length > 0 ? combinedActivity.map((activity, index) => (
                        <button key={index} onClick={() => handleSelectActivity(activity.data, activity.type)} className="w-full text-right p-3 bg-gray-700 rounded-lg hover:bg-gray-600 transition-colors text-gray-100">
                           {activity.type === 'order' ? (
                                <div>
                                    <div className="flex justify-between items-center">
                                       <span className="font-bold text-blue-500">{`طلب #${activity.data.id.slice(0, 8)} (${activity.data.user.name})`}</span>
                                       <span className="text-sm text-gray-400">{new Date(activity.data.timestamp).toLocaleString()}</span>
                                    </div>
                                    <p className="text-sm">المجموع: <span className="font-semibold">{activity.data.totalAmount.toLocaleString()} د.ع</span> - الحالة: {activity.data.status}</p>
                                </div>
                           ) : (
                                <div>
                                    <div className="flex justify-between items-center">
                                       <span className="font-bold text-green-500">تسديد</span>
                                       <span className="text-sm text-gray-400">{new Date(activity.data.timestamp).toLocaleString()}</span>
                                    </div>
                                    <p className="text-sm">المبلغ: <span className="font-semibold">{activity.data.amount.toLocaleString()} د.ع</span></p>
                                    {activity.data.notes && <p className="text-xs text-gray-300 mt-1">ملاحظات: {activity.data.notes}</p>}
                                </div>
                           )}
                        </button>
                    )) : <p className="text-center text-gray-400 py-4">لا توجد حركات لهذا الزبون.</p>}
                </div>
            </Modal>
        );
    };

    return (
        <div className="p-4 sm:p-6">
            {editingCustomer && <CustomerEditModal />}
            {activityCustomer && <CustomerActivityModal />}
            <ConfirmationModal isOpen={!!customerToDelete} title="تأكيد حذف الزبون" message={`هل أنت متأكد من حذف ${customerToDelete?.storeName}؟ سيتم حذف جميع الطلبات المتعلقة به.`} onClose={() => setCustomerToDelete(null)} onConfirm={() => { if(customerToDelete) onDeleteCustomer(customerToDelete.id); setCustomerToDelete(null); }} />

            <h2 className="text-2xl font-bold mb-4 text-white">إدارة الزبائن</h2>
             <div className="bg-gray-800 p-4 rounded-lg shadow-sm mb-4">
                <div className="flex flex-col sm:flex-row gap-4">
                    <div className="relative flex-grow">
                        <SearchIcon className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"/>
                        <input type="text" placeholder="ابحث بالاسم أو الرقم..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full p-2 pr-10 border border-gray-600 rounded-lg bg-gray-700 text-white placeholder-gray-400" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false" />
                    </div>
                     <div className="flex items-center gap-2 bg-gray-700 p-1 rounded-lg">
                         <button onClick={() => setFilter('all')} className={`px-4 py-1.5 text-sm rounded-md ${filter === 'all' ? 'bg-amber-500 text-white' : 'text-gray-200'}`}>الكل</button>
                         <button onClick={() => setFilter('permanent')} className={`px-4 py-1.5 text-sm rounded-md ${filter === 'permanent' ? 'bg-amber-500 text-white' : 'text-gray-200'}`}>ثابتين</button>
                         <button onClick={() => setFilter('guest')} className={`px-4 py-1.5 text-sm rounded-md ${filter === 'guest' ? 'bg-amber-500 text-white' : 'text-gray-200'}`}>سريعين</button>
                     </div>
                </div>
            </div>
             <div className="bg-gray-800 rounded-lg shadow-sm overflow-hidden">
                <div className="overflow-x-auto hidden md:block">
                    <table className="w-full text-right text-gray-100">
                        <thead className="bg-gray-700">
                            <tr>
                                <th className="p-3">اسم الماركت</th>
                                <th className="p-3">رقم الهاتف</th>
                                <th className="p-3">نوع الحساب</th>
                                <th className="p-3">آخر دخول</th>
                                <th className="p-3 text-center">الحالة</th>
                                <th className="p-3 text-center">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredCustomers.map(c => (
                                <tr key={c.id} className="border-b border-gray-700 last:border-b-0">
                                    <td className="p-3">{c.storeName}</td>
                                    <td className="p-3">{c.phoneNumber}</td>
                                    <td className="p-3">{c.accountType === 'permanent' ? 'ثابت' : 'سريع'}</td>
                                    <td className="p-3 text-sm">{c.lastLoginAt ? new Date(c.lastLoginAt).toLocaleString('ar-EG') : 'لم يسجل دخول'}</td>
                                    <td className="p-3 text-center">
                                        <span className={`px-2 py-1 text-xs rounded-full ${c.isActive ? 'bg-green-800 text-green-100' : 'bg-red-800 text-red-100'}`}>
                                            {c.isActive ? 'نشط' : 'معطل'}
                                        </span>
                                    </td>
                                    <td className="p-3 text-center flex justify-center items-center space-x-1 rtl:space-x-reverse">
                                        <button onClick={() => setActivityCustomer(c)} className="p-2 text-gray-400 hover:bg-gray-700 rounded-full" title="حركة الزبون"><ChartBarIcon className="w-5 h-5" /></button>
                                        <button onClick={() => onNavigate('conversations', { userId: c.id })} className="p-2 text-gray-400 hover:bg-gray-700 rounded-full" title="محادثة"><ChatBubbleIcon className="w-5 h-5" /></button>
                                        <button onClick={() => setEditingCustomer(c)} className="p-2 text-blue-400 hover:bg-blue-900/30 rounded-full" title="تعديل"><PencilIcon className="w-5 h-5" /></button>
                                        <button onClick={() => setCustomerToDelete(c)} className="p-2 text-red-400 hover:bg-red-900/30 rounded-full" title="حذف"><TrashIcon className="w-5 h-5" /></button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {/* Mobile Card View */}
                <div className="md:hidden space-y-3 p-3 bg-gray-900">
                     {filteredCustomers.map(c => (
                         <div key={c.id} className="bg-gray-800 rounded-lg shadow p-4 space-y-3 text-gray-100">
                             <div className="flex justify-between items-start">
                                 <div>
                                     <p className="font-bold">{c.storeName}</p>
                                     <p className="text-sm text-gray-400">{c.phoneNumber}</p>
                                 </div>
                                 <span className={`px-2 py-1 text-xs rounded-full ${c.accountType === 'permanent' ? 'bg-blue-800 text-blue-100' : 'bg-green-800 text-green-100'}`}>
                                    {c.accountType === 'permanent' ? 'ثابت' : 'سريع'}
                                 </span>
                             </div>
                              <p className="text-xs text-gray-400">آخر دخول: {c.lastLoginAt ? new Date(c.lastLoginAt).toLocaleString('ar-EG') : 'لم يسجل دخول'}</p>
                              <div className="flex justify-between items-center border-t border-gray-700 pt-3 mt-3">
                                <p className="text-xs text-gray-400">تاريخ الإنشاء: {new Date(c.createdAt).toLocaleDateString()}</p>
                                <div className="flex items-center space-x-1 rtl:space-x-reverse">
                                   <button onClick={() => setActivityCustomer(c)} className="p-2 text-gray-400 hover:bg-gray-700 rounded-full" title="حركة الزبون"><ChartBarIcon className="w-5 h-5" /></button>
                                   <button onClick={() => onNavigate('conversations', { userId: c.id })} className="p-2 text-gray-400 hover:bg-gray-700 rounded-full" title="محادثة"><ChatBubbleIcon className="w-5 h-5" /></button>
                                   <button onClick={() => setEditingCustomer(c)} className="p-2 text-blue-400 hover:bg-blue-900/30 rounded-full" title="تعديل"><PencilIcon className="w-5 h-5" /></button>
                                   <button onClick={() => setCustomerToDelete(c)} className="p-2 text-red-400 hover:bg-red-900/30 rounded-full" title="حذف"><TrashIcon className="w-5 h-5" /></button>
                               </div>
                             </div>
                         </div>
                     ))}
                </div>
            </div>
        </div>
    );
};

const RepresentativesView: React.FC<{ 
    representatives: Representative[],
    orders: Order[],
    payments: Payment[],
    customers: Customer[],
    onNavigate: (view: View, filter?: any) => void;
    onAddRepresentative: (rep: Omit<Representative, 'id' | 'createdAt'>) => void;
    onUpdateRepresentative: (rep: Representative) => void,
    onDeleteRepresentative: (repId: string) => void
}> = ({ representatives, orders, payments, customers, onNavigate, onAddRepresentative, onUpdateRepresentative, onDeleteRepresentative }) => {
    const [editingRep, setEditingRep] = useState<Representative | null>(null);
    const [isAdding, setIsAdding] = useState(false);
    const [repToDelete, setRepToDelete] = useState<Representative | null>(null);
    const [showPassword, setShowPassword] = useState(false);
    const [activityRep, setActivityRep] = useState<Representative | null>(null);

    const RepEditModal: React.FC<{isAddingMode: boolean}> = ({ isAddingMode }) => {
        const initialState = { name: '', password: '', isActive: true };
        const [repData, setRepData] = useState<Partial<Representative> & { password?: string }>(isAddingMode ? initialState : editingRep);
        
        if (!repData) return null;

        const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
            setRepData({ ...repData, [e.target.name]: e.target.value });
        };
        const handleToggleActive = () => {
            setRepData(prev => prev ? { ...prev, isActive: !prev.isActive } : null);
        };
        const handleSubmit = (e: React.FormEvent) => {
            e.preventDefault();
            if(isAddingMode) {
                onAddRepresentative(repData as Omit<Representative, 'id' | 'createdAt'>);
            } else {
                onUpdateRepresentative(repData as Representative);
            }
            setEditingRep(null);
            setIsAdding(false);
        };

        return (
            <Modal title={isAddingMode ? "إضافة مندوب جديد" : `تعديل المندوب: ${repData.name}`} onClose={() => { setEditingRep(null); setIsAdding(false); }} size="lg">
                <form onSubmit={handleSubmit} className="space-y-4">
                     <div>
                        <label className="block text-sm font-medium text-gray-200">اسم المندوب</label>
                        <input type="text" name="name" value={repData.name} onChange={handleChange} className="w-full p-2 border border-gray-600 rounded bg-gray-700 text-white" required autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-200">الرمز السري</label>
                        <div className="relative">
                            <input type={showPassword ? 'text' : 'password'} name="password" value={repData.password || ''} onChange={handleChange} className="w-full p-2 border border-gray-600 rounded pr-10 bg-gray-700 text-white" required autoComplete="new-password" />
                             <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 left-0 px-3 flex items-center text-gray-400">
                                {showPassword ? <EyeOffIcon className="w-5 h-5"/> : <EyeIcon className="w-5 h-5"/>}
                            </button>
                        </div>
                    </div>
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                        <input
                            id="repActive"
                            type="checkbox"
                            checked={repData.isActive}
                            onChange={handleToggleActive}
                            className="h-4 w-4 text-amber-600 border-gray-500 rounded bg-gray-700"
                        />
                        <label htmlFor="repActive" className="text-sm text-gray-100">حساب نشط</label>
                    </div>
                    <div className="flex justify-end space-x-2 rtl:space-x-reverse pt-2">
                         <button type="button" onClick={() => { setEditingRep(null); setIsAdding(false); }} className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700">إلغاء</button>
                         <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">حفظ</button>
                    </div>
                </form>
            </Modal>
        );
    };

    const RepActivityModal = () => {
        const [view, setView] = useState<'list' | 'order' | 'payment'>('list');
        const [selectedItem, setSelectedItem] = useState<Order | Payment | null>(null);

        useEffect(() => {
            setView('list');
            setSelectedItem(null);
        }, [activityRep]);

        if (!activityRep) return null;
        
        const handleBackToList = () => {
            setView('list');
            setSelectedItem(null);
        };

        const handleSelectActivity = (item: Order | Payment, type: 'order' | 'payment') => {
            setSelectedItem(item);
            setView(type);
        };
        
        if (view === 'order' && selectedItem && 'items' in selectedItem) {
            const order = selectedItem;
            const customer = customers.find(c => c.id === order.user.id);
            return (
                <Modal title={`فاتورة #${order.id.slice(0, 8)}`} onClose={() => setActivityRep(null)} size="3xl">
                     <button onClick={handleBackToList} className="mb-4 flex items-center text-blue-500 font-semibold hover:text-blue-400">
                        <BackIcon className="w-5 h-5 transform rotate-180 ml-2" /> رجوع إلى قائمة الحركة
                    </button>
                    <InvoiceContent order={order} customer={customer} />
                </Modal>
            );
        }
    
        if (view === 'payment' && selectedItem && 'amount' in selectedItem) {
            const payment = selectedItem;
            return (
                 <Modal title={`تفاصيل التسديد #${payment.id.slice(0, 8)}`} onClose={() => setActivityRep(null)} size="lg">
                    <button onClick={handleBackToList} className="mb-4 flex items-center text-blue-500 font-semibold hover:text-blue-400">
                        <BackIcon className="w-5 h-5 transform rotate-180 ml-2" /> رجوع إلى قائمة الحركة
                    </button>
                    <PaymentDetailsContent payment={payment} />
                </Modal>
            );
        }
        
        const repOrders = orders.filter(o => o.placedBy?.id === activityRep.id);
        const repPayments = payments.filter(p => p.representativeId === activityRep.id);
        
        const combinedActivity = [
            ...repOrders.map(o => ({ type: 'order' as const, data: o, timestamp: o.timestamp })),
            ...repPayments.map(p => ({ type: 'payment' as const, data: p, timestamp: p.timestamp }))
        ].sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

        return (
            <Modal title={`حركة المندوب: ${activityRep.name}`} onClose={() => setActivityRep(null)} size="4xl">
                <div className="max-h-[60vh] overflow-y-auto space-y-2">
                    {combinedActivity.length > 0 ? combinedActivity.map((activity, index) => (
                         <button key={index} onClick={() => handleSelectActivity(activity.data, activity.type)} className="w-full text-right p-3 bg-gray-700 rounded-lg hover:bg-gray-600 transition-colors text-gray-100">
                            {activity.type === 'order' ? (
                                <div>
                                    <div className="flex justify-between items-center">
                                       <span className="font-bold text-blue-500">{`طلب لـ ${activity.data.user.name} (#${activity.data.id.slice(0,8)})`}</span>
                                       <span className="text-sm text-gray-400">{new Date(activity.data.timestamp).toLocaleString()}</span>
                                    </div>
                                    <p className="text-sm">المجموع: <span className="font-semibold">{(activity.data as Order).totalAmount.toLocaleString()} د.ع</span> - الحالة: {activity.data.status}</p>
                                </div>
                           ) : (
                                <div>
                                    <div className="flex justify-between items-center">
                                       <span className="font-bold text-green-500">تسديد من {activity.data.customerName}</span>
                                       <span className="text-sm text-gray-400">{new Date(activity.data.timestamp).toLocaleString()}</span>
                                    </div>
                                    <p className="text-sm">المبلغ: <span className="font-semibold">{(activity.data as Payment).amount.toLocaleString()} د.ع</span></p>
                                </div>
                           )}
                         </button>
                    )) : <p className="text-center text-gray-400 py-4">لا توجد حركات لهذا المندوب.</p>}
                </div>
            </Modal>
        );
    };

    return (
        <div className="p-4 sm:p-6">
            {(editingRep || isAdding) && <RepEditModal isAddingMode={isAdding} />}
            {activityRep && <RepActivityModal />}
            <ConfirmationModal isOpen={!!repToDelete} title="تأكيد حذف المندوب" message={`هل أنت متأكد من حذف ${repToDelete?.name}؟`} onClose={() => setRepToDelete(null)} onConfirm={() => { if(repToDelete) onDeleteRepresentative(repToDelete.id); setRepToDelete(null); }} />

            <div className="flex flex-col sm:flex-row justify-between items-center mb-4 gap-2">
                <h2 className="text-2xl font-bold text-white">إدارة المناديب</h2>
                <button onClick={() => { setIsAdding(true); setEditingRep(null); }} className="bg-amber-600 text-white p-2 rounded-lg hover:bg-amber-700 flex items-center space-x-2 rtl:space-x-reverse">
                    <PlusIcon className="w-5 h-5"/>
                    <span>إضافة مندوب</span>
                </button>
            </div>
             <div className="bg-gray-800 rounded-lg shadow-sm overflow-hidden">
                <div className="overflow-x-auto hidden md:block">
                     <table className="w-full text-right text-gray-100">
                        <thead className="bg-gray-700">
                            <tr>
                                <th className="p-3">اسم المندوب</th>
                                <th className="p-3">تاريخ الإنشاء</th>
                                <th className="p-3 text-center">الحالة</th>
                                <th className="p-3 text-center">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {representatives.map(r => (
                                <tr key={r.id} className="border-b border-gray-700 last:border-b-0">
                                    <td className="p-3">{r.name}</td>
                                    <td className="p-3">{new Date(r.createdAt).toLocaleDateString()}</td>
                                    <td className="p-3 text-center">
                                        <span className={`px-2 py-1 text-xs rounded-full ${r.isActive ? 'bg-green-800 text-green-100' : 'bg-red-800 text-red-100'}`}>
                                            {r.isActive ? 'نشط' : 'معطل'}
                                        </span>
                                    </td>
                                    <td className="p-3 text-center flex justify-center items-center space-x-1 rtl:space-x-reverse">
                                        <button onClick={() => setActivityRep(r)} className="p-2 text-gray-400 hover:bg-gray-700 rounded-full" title="حركة المندوب"><ChartBarIcon className="w-5 h-5" /></button>
                                        <button onClick={() => onNavigate('conversations', { userId: r.id })} className="p-2 text-gray-400 hover:bg-gray-700 rounded-full" title="محادثة"><ChatBubbleIcon className="w-5 h-5" /></button>
                                        <button onClick={() => setEditingRep(r)} className="p-2 text-blue-400 hover:bg-blue-900/30 rounded-full" title="تعديل"><PencilIcon className="w-5 h-5" /></button>
                                        <button onClick={() => setRepToDelete(r)} className="p-2 text-red-400 hover:bg-red-900/30 rounded-full" title="حذف"><TrashIcon className="w-5 h-5" /></button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {/* Mobile Card View */}
                 <div className="md:hidden space-y-3 p-3 bg-gray-900">
                     {representatives.map(r => (
                         <div key={r.id} className="bg-gray-800 rounded-lg shadow p-4 space-y-3 text-gray-100">
                             <div className="flex justify-between items-start">
                                 <div>
                                     <p className="font-bold">{r.name}</p>
                                     <p className="text-xs text-gray-400">تاريخ الإنشاء: {new Date(r.createdAt).toLocaleDateString()}</p>
                                 </div>
                                 <span className={`px-2 py-1 text-xs rounded-full ${r.isActive ? 'bg-green-800 text-green-100' : 'bg-red-800 text-red-100'}`}>
                                    {r.isActive ? 'نشط' : 'معطل'}
                                 </span>
                             </div>
                              <div className="flex justify-end items-center border-t border-gray-700 pt-3 mt-3">
                                <div className="flex items-center space-x-1 rtl:space-x-reverse">
                                   <button onClick={() => setActivityRep(r)} className="p-2 text-gray-400 hover:bg-gray-700 rounded-full" title="حركة المندوب"><ChartBarIcon className="w-5 h-5" /></button>
                                   <button onClick={() => onNavigate('conversations', { userId: r.id })} className="p-2 text-gray-400 hover:bg-gray-700 rounded-full" title="محادثة"><ChatBubbleIcon className="w-5 h-5" /></button>
                                   <button onClick={() => setEditingRep(r)} className="p-2 text-blue-400 hover:bg-blue-900/30 rounded-full" title="تعديل"><PencilIcon className="w-5 h-5" /></button>
                                   <button onClick={() => setRepToDelete(r)} className="p-2 text-red-400 hover:bg-red-900/30 rounded-full" title="حذف"><TrashIcon className="w-5 h-5" /></button>
                               </div>
                             </div>
                         </div>
                     ))}
                </div>
            </div>
        </div>
    );
};

const PaymentsView: React.FC<{
    payments: Payment[],
    onUpdatePayment: (payment: Payment) => void,
    onDeletePayment: (paymentId: string) => void
}> = ({ payments, onUpdatePayment, onDeletePayment }) => {
    const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
    const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);
    const [searchTerm, setSearchTerm] = useState('');

    const filteredPayments = useMemo(() => {
        return payments
            .filter(p => p.customerName.toLowerCase().includes(searchTerm.toLowerCase()) || p.representativeName.toLowerCase().includes(searchTerm.toLowerCase()))
            .sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }, [payments, searchTerm]);


    const PaymentEditModal = () => {
        const [paymentData, setPaymentData] = useState<Payment | null>(editingPayment);
        if (!paymentData) return null;

        const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            const { name, value } = e.target;
            setPaymentData(prev => prev ? {...prev, [name]: name === 'amount' ? Number(value) : value} : null);
        };
        const handleSubmit = (e: React.FormEvent) => {
            e.preventDefault();
            if(paymentData) {
                onUpdatePayment(paymentData);
            }
            setEditingPayment(null);
        };

        return (
             <Modal title={`تعديل التسديد`} onClose={() => setEditingPayment(null)} size="lg">
                <form onSubmit={handleSubmit} className="space-y-4">
                     <div>
                        <label className="block text-sm font-medium text-gray-200">اسم الزبون</label>
                        <input type="text" name="customerName" value={paymentData.customerName} onChange={handleChange} className="w-full p-2 border border-gray-600 rounded bg-gray-700 text-white" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-200">المبلغ</label>
                        <input type="number" name="amount" value={paymentData.amount} onChange={handleChange} className="w-full p-2 border border-gray-600 rounded bg-gray-700 text-white" autoComplete="off" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-200">ملاحظات</label>
                        <textarea name="notes" value={paymentData.notes} onChange={handleChange} className="w-full p-2 border border-gray-600 rounded bg-gray-700 text-white" rows={3}/>
                    </div>
                    <div className="flex justify-end space-x-2 rtl:space-x-reverse pt-2">
                       <button type="button" onClick={() => setEditingPayment(null)} className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700">إلغاء</button>
                       <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">حفظ</button>
                    </div>
                </form>
            </Modal>
        );
    };

    return (
        <div className="p-4 sm:p-6">
            {editingPayment && <PaymentEditModal />}
            <ConfirmationModal 
                isOpen={!!paymentToDelete} 
                title="تأكيد حذف التسديد" 
                message="هل أنت متأكد من حذف هذا التسديد؟" 
                onConfirm={() => { if (paymentToDelete) { onDeletePayment(paymentToDelete.id); setPaymentToDelete(null); } }} 
                onClose={() => setPaymentToDelete(null)} 
            />
            <h2 className="text-2xl font-bold mb-4 text-white">إدارة التسديدات</h2>
            <div className="bg-gray-800 p-4 rounded-lg shadow-sm mb-4">
                <div className="relative">
                    <SearchIcon className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"/>
                    <input type="text" placeholder="ابحث باسم الزبون أو المندوب..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full p-2 pr-10 border border-gray-600 rounded-lg bg-gray-700 text-white placeholder-gray-400" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false" />
                </div>
            </div>
            <div className="bg-gray-800 rounded-lg shadow-sm overflow-hidden">
                <div className="overflow-x-auto hidden md:block">
                    <table className="w-full text-right text-gray-100">
                        <thead className="bg-gray-700">
                            <tr>
                                <th className="p-3">الزبون</th>
                                <th className="p-3">المندوب</th>
                                <th className="p-3">المبلغ</th>
                                <th className="p-3">التاريخ</th>
                                <th className="p-3 text-center">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredPayments.map(p => (
                                <tr key={p.id} className={`border-b border-gray-700 last:border-b-0 ${p.isRecorded ? 'bg-green-900/30' : ''}`}>
                                    <td className="p-3">{p.customerName}</td>
                                    <td className="p-3">{p.representativeName}</td>
                                    <td className="p-3 font-semibold text-green-400">{p.amount.toLocaleString()} د.ع</td>
                                    <td className="p-3">{new Date(p.timestamp).toLocaleString()}</td>
                                    <td className="p-3 text-center flex justify-center items-center space-x-1 rtl:space-x-reverse">
                                        <button onClick={() => onUpdatePayment({ ...p, isRecorded: !p.isRecorded })} className={`p-2 rounded-full ${p.isRecorded ? 'text-green-400' : 'text-gray-400'} hover:bg-gray-700`} title={p.isRecorded ? "إلغاء تقييد التسديد" : "تم تقييد التسديد"}>
                                            <CheckCircleIcon className="w-5 h-5" />
                                        </button>
                                        <button onClick={() => setEditingPayment(p)} className="p-2 text-blue-400 hover:bg-blue-900/30 rounded-full" title="تعديل"><PencilIcon className="w-5 h-5" /></button>
                                        <button onClick={() => setPaymentToDelete(p)} className="p-2 text-red-400 hover:bg-red-900/30 rounded-full" title="حذف"><TrashIcon className="w-5 h-5" /></button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {/* Mobile Card View */}
                <div className="md:hidden space-y-3 p-3 bg-gray-900">
                    {filteredPayments.map(p => (
                        <div key={p.id} className={`rounded-lg shadow p-4 space-y-3 text-gray-100 ${p.isRecorded ? 'bg-green-800/20 border border-green-700' : 'bg-gray-800'}`}>
                            <div className="flex justify-between items-start">
                                <div>
                                    <p className="font-bold">{p.customerName}</p>
                                    <p className="text-sm text-gray-400">بواسطة: {p.representativeName}</p>
                                </div>
                                <p className="font-semibold text-green-400 text-lg">{p.amount.toLocaleString()} د.ع</p>
                            </div>
                            <div className="flex justify-between items-center border-t border-gray-700 pt-3 mt-3">
                                <p className="text-xs text-gray-400">{new Date(p.timestamp).toLocaleString()}</p>
                                <div className="flex items-center space-x-1 rtl:space-x-reverse">
                                     <button onClick={() => onUpdatePayment({ ...p, isRecorded: !p.isRecorded })} className={`p-2 rounded-full ${p.isRecorded ? 'text-green-400' : 'text-gray-400'} hover:bg-gray-700`} title={p.isRecorded ? "إلغاء تقييد التسديد" : "تم تقييد التسديد"}>
                                        <CheckCircleIcon className="w-5 h-5" />
                                    </button>
                                    <button onClick={() => setEditingPayment(p)} className="p-2 text-blue-400 hover:bg-blue-900/30 rounded-full" title="تعديل"><PencilIcon className="w-5 h-5" /></button>
                                    <button onClick={() => setPaymentToDelete(p)} className="p-2 text-red-400 hover:bg-red-900/30 rounded-full" title="حذف"><TrashIcon className="w-5 h-5" /></button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};


const ConversationsView: React.FC<{
    messages: Message[];
    initialUserId?: string;
    onSendMessage: (text?: string, imageUrl?: string, userId?: string, userName?: string) => void;
    onDeleteConversation: (userId: string) => void;
}> = ({ messages, initialUserId, onSendMessage, onDeleteConversation }) => {
    
    const conversationThreads = useMemo(() => {
        const threads = new Map<string, { userName: string, lastMessage: Message, unreadCount: number }>();
        messages.forEach(msg => {
            const existing = threads.get(msg.userId);
            if (!existing || new Date(msg.timestamp) > new Date(existing.lastMessage.timestamp)) {
                threads.set(msg.userId, {
                    userName: msg.userName,
                    lastMessage: msg,
                    unreadCount: existing?.unreadCount ?? 0 // Note: unread count logic would be more complex
                });
            }
        });
        return Array.from(threads.values()).sort((a,b) => new Date(b.lastMessage.timestamp).getTime() - new Date(a.lastMessage.timestamp).getTime());
    }, [messages]);

    const [selectedThreadId, setSelectedThreadId] = useState<string | null>(initialUserId || conversationThreads[0]?.lastMessage.userId || null);
    const [conversationToDelete, setConversationToDelete] = useState<string | null>(null);
    const [text, setText] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, selectedThreadId]);
    
    const handleDeleteConfirm = () => {
        if (conversationToDelete) {
            onDeleteConversation(conversationToDelete);
            if (selectedThreadId === conversationToDelete) {
                setSelectedThreadId(null);
            }
            setConversationToDelete(null);
        }
    };

    const handleSendMessage = (e: React.FormEvent) => {
        e.preventDefault();
        const selectedThread = conversationThreads.find(t => t.lastMessage.userId === selectedThreadId);
        if (text.trim() && selectedThread) {
            onSendMessage(text, undefined, selectedThreadId!, selectedThread.userName);
            setText('');
        }
    };

    const handleImageSend = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        const selectedThread = conversationThreads.find(t => t.lastMessage.userId === selectedThreadId);
        if (!file || !selectedThread) return;
        const reader = new FileReader();
        reader.onload = () => {
            onSendMessage(undefined, reader.result as string, selectedThreadId!, selectedThread.userName);
        };
        reader.readAsDataURL(file);
        if (e.target) e.target.value = '';
    };

    const selectedMessages = useMemo(() => {
        return messages.filter(m => m.userId === selectedThreadId);
    }, [messages, selectedThreadId]);

    const SideBar = () => (
        <div className="w-full sm:w-1/3 bg-gray-800 border-l border-gray-700 flex flex-col">
            <div className="p-4 border-b border-gray-700">
                <h2 className="text-xl font-bold text-white">المحادثات</h2>
            </div>
            <div className="flex-1 overflow-y-auto">
                {conversationThreads.map(thread => (
                    <div key={thread.lastMessage.userId} className={`relative w-full text-right border-b border-gray-700 group ${selectedThreadId === thread.lastMessage.userId ? 'bg-amber-900/50' : 'hover:bg-gray-700'}`}>
                        <button onClick={() => setSelectedThreadId(thread.lastMessage.userId)} className="w-full h-full p-4 text-right">
                            <p className="font-bold text-white">{thread.userName}</p>
                            <p className="text-sm text-gray-400 truncate">{thread.lastMessage.text || 'صورة'}</p>
                        </button>
                        <button 
                            onClick={(e) => { e.stopPropagation(); setConversationToDelete(thread.lastMessage.userId); }}
                            className="absolute top-1/2 -translate-y-1/2 left-2 rtl:left-auto rtl:right-2 p-2 text-red-500 rounded-full opacity-0 group-hover:opacity-100 hover:bg-red-900/50 transition-opacity"
                            title="حذف المحادثة"
                        >
                            <TrashIcon className="w-5 h-5" />
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
    
    const ChatWindow = () => (
        <div className={`w-full sm:w-2/3 bg-gray-900 flex flex-col ${!selectedThreadId && 'hidden sm:flex'}`}>
            {selectedThreadId ? (
                <>
                    <div className="p-4 bg-gray-800 border-b border-gray-700 flex justify-between items-center">
                        <h3 className="text-lg font-bold text-white">{conversationThreads.find(t => t.lastMessage.userId === selectedThreadId)?.userName}</h3>
                         <button onClick={() => setSelectedThreadId(null)} className="sm:hidden text-gray-300 hover:text-white">
                            <BackIcon className="w-6 h-6 transform rotate-180" />
                        </button>
                    </div>
                    <div className="flex-1 p-4 overflow-y-auto space-y-4">
                        {selectedMessages.map(msg => (
                            <div key={msg.id} className={`flex ${msg.sender === 'admin' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-xs md:max-w-md p-3 rounded-xl ${msg.sender === 'admin' ? 'bg-amber-600 text-white' : 'bg-gray-700 text-gray-100'}`}>
                                    {msg.imageUrl && <img src={msg.imageUrl} alt="attachment" className="rounded-lg max-w-full h-auto mb-2" />}
                                    {msg.text && <p className="break-words">{msg.text}</p>}
                                    <p className={`text-xs mt-1 ${msg.sender === 'admin' ? 'text-amber-100' : 'text-gray-400'}`}>{new Date(msg.timestamp).toLocaleTimeString()}</p>
                                </div>
                            </div>
                        ))}
                        <div ref={messagesEndRef} />
                    </div>
                    <div className="p-4 bg-gray-800 border-t border-gray-700">
                        <form onSubmit={handleSendMessage} className="flex space-x-3 rtl:space-x-reverse">
                            <input type="file" ref={fileInputRef} onChange={handleImageSend} accept="image/*" className="hidden" />
                            <button type="button" onClick={() => fileInputRef.current?.click()} className="p-3 bg-gray-700 text-gray-100 rounded-lg hover:bg-gray-600">
                                <PaperClipIcon className="w-5 h-5"/>
                            </button>
                            <input
                              type="text"
                              value={text}
                              onChange={(e) => setText(e.target.value)}
                              placeholder="اكتب ردك هنا..."
                              className="flex-1 p-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                              autoComplete="off"
                            />
                            <button type="submit" className="bg-amber-600 text-white font-semibold px-6 py-2 rounded-lg hover:bg-amber-700">إرسال</button>
                        </form>
                    </div>
                </>
            ) : <div className="flex-1 flex items-center justify-center text-gray-500">اختر محادثة لعرضها</div>}
        </div>
    );

    return (
        <>
            <ConfirmationModal
                isOpen={!!conversationToDelete}
                title="تأكيد حذف المحادثة"
                message="هل أنت متأكد من حذف هذه المحادثة بالكامل؟"
                onConfirm={handleDeleteConfirm}
                onClose={() => setConversationToDelete(null)}
            />
            <div className="flex h-[calc(100vh-68px)]">
                <div className={`w-full sm:w-auto ${selectedThreadId ? 'hidden sm:block' : 'block'}`}>
                    <SideBar />
                </div>
                <div className={`w-full sm:w-auto flex-grow ${!selectedThreadId ? 'hidden sm:flex' : 'flex'}`}>
                     <ChatWindow />
                </div>
            </div>
        </>
    );
};

const NotificationsView: React.FC<{
    notifications: Notification[];
    onSendNotification: (notification: Omit<Notification, 'id' | 'timestamp' | 'expiresAt'>) => void;
    onDeleteNotification: (notificationId: string) => void;
}> = ({ notifications, onSendNotification, onDeleteNotification }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [notificationToDelete, setNotificationToDelete] = useState<Notification | null>(null);

    const NotificationModal = () => {
        const [message, setMessage] = useState('');
        const [targetAudience, setTargetAudience] = useState<'all' | 'customers' | 'representatives' | 'permanent_customers' | 'guest_customers'>('all');
        const [duration, setDuration] = useState<'open' | '1h' | '12h' | '24h'>('open');

        const handleSubmit = (e: React.FormEvent) => {
            e.preventDefault();
            if (message.trim()) {
                onSendNotification({ message, targetAudience, duration });
                setIsModalOpen(false);
            }
        };

        return (
            <Modal title="إرسال إشعار جديد" onClose={() => setIsModalOpen(false)} size="lg">
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-200">نص الرسالة</label>
                        <textarea value={message} onChange={e => setMessage(e.target.value)} rows={4} className="w-full p-2 border border-gray-600 rounded bg-gray-700 text-white" required />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-200">الجمهور المستهدف</label>
                        <select value={targetAudience} onChange={e => setTargetAudience(e.target.value as any)} className="w-full p-2 border border-gray-600 rounded bg-gray-700 text-white">
                            <option value="all">الكل</option>
                            <option value="customers">كل الزبائن</option>
                            <option value="permanent_customers">الزبائن الثابتين فقط</option>
                            <option value="guest_customers">الزبائن السريعين فقط</option>
                            <option value="representatives">المناديب</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-200">مدة الإشعار</label>
                         <select value={duration} onChange={e => setDuration(e.target.value as any)} className="w-full p-2 border border-gray-600 rounded bg-gray-700 text-white">
                            <option value="open">يبقى مفتوحاً</option>
                            <option value="1h">ساعة واحدة</option>
                            <option value="12h">12 ساعة</option>
                            <option value="24h">24 ساعة</option>
                        </select>
                    </div>
                    <div className="flex justify-end space-x-2 rtl:space-x-reverse pt-2">
                         <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700">إلغاء</button>
                         <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">إرسال</button>
                    </div>
                </form>
            </Modal>
        );
    };

    return (
        <div className="p-4 sm:p-6">
            {isModalOpen && <NotificationModal />}
            <ConfirmationModal isOpen={!!notificationToDelete} title="تأكيد حذف الإشعار" message="هل أنت متأكد من حذف هذا الإشعار؟" onClose={() => setNotificationToDelete(null)} onConfirm={() => { if(notificationToDelete) onDeleteNotification(notificationToDelete.id); setNotificationToDelete(null); }} />
            <div className="flex flex-col sm:flex-row justify-between items-center mb-4 gap-4">
                <h2 className="text-2xl font-bold text-white">إدارة الإشعارات</h2>
                <button onClick={() => setIsModalOpen(true)} className="bg-amber-600 text-white p-2 rounded-lg hover:bg-amber-700 flex items-center space-x-2 rtl:space-x-reverse w-full sm:w-auto justify-center">
                    <PlusIcon className="w-5 h-5" /><span>إشعار جديد</span>
                </button>
            </div>
            <div className="space-y-4">
                {notifications.length > 0 ? notifications.map(n => (
                    <div key={n.id} className="bg-gray-800 rounded-lg shadow p-4 flex justify-between items-start gap-4">
                        <div className="flex-grow">
                            <p className="text-gray-100">{n.message}</p>
                            <p className="text-xs text-gray-400 mt-2">{new Date(n.timestamp).toLocaleString()}</p>
                        </div>
                        <button onClick={() => setNotificationToDelete(n)} className="text-red-500 hover:text-red-400 p-1 flex-shrink-0"><TrashIcon className="w-5 h-5" /></button>
                    </div>
                )) : <p className="text-center text-gray-400 py-8">لا توجد إشعارات حالياً.</p>}
            </div>
        </div>
    );
};

const ReportsView: React.FC = () => {
    return (
        <div className="p-4 sm:p-6">
            <h2 className="text-2xl font-bold mb-4 text-white">التقارير</h2>
            <div className="text-center py-16 bg-gray-800 rounded-lg">
                <ChartPieIcon className="w-16 h-16 mx-auto text-gray-500 mb-4" />
                <h3 className="text-xl text-gray-400">قسم التقارير قيد الإنشاء حالياً.</h3>
            </div>
        </div>
    );
};

const DataView: React.FC<{
    onImportProducts: (products: Product[]) => Promise<boolean>;
    onShowSuccessMessage: (message: string) => void;
    onShowErrorMessage: (message: string) => void;
    products: Product[];
}> = ({ onImportProducts, onShowSuccessMessage, onShowErrorMessage, products }) => {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        try {
            const text = await file.text();
            const importedProducts = JSON.parse(text);
            if (!Array.isArray(importedProducts)) throw new Error("الملف يجب أن يحتوي على مصفوفة من المنتجات.");
            
            const success = await onImportProducts(importedProducts);
            if (success) {
                onShowSuccessMessage("تم استيراد وتحديث المنتجات بنجاح.");
            }
        } catch (error) {
            onShowErrorMessage("فشل استيراد الملف. تأكد من أنه ملف JSON صالح.", error);
        } finally {
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };
    
    const handleExport = () => {
        const dataStr = JSON.stringify(products, null, 2);
        const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
        
        const exportFileDefaultName = 'products_export.json';
        
        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', exportFileDefaultName);
        linkElement.click();
        onShowSuccessMessage("تم تصدير المنتجات بنجاح.");
    };

    return (
        <div className="p-4 sm:p-6">
            <h2 className="text-2xl font-bold mb-4 text-white">إدارة البيانات</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-gray-800 p-6 rounded-lg">
                    <h3 className="text-lg font-bold mb-3 text-white">استيراد المنتجات</h3>
                    <p className="text-sm text-gray-400 mb-4">استورد قائمة المنتجات من ملف JSON. سيتم دمج المنتجات الجديدة وتحديث الموجودة بناءً على 'id'.</p>
                    <input type="file" accept=".json" onChange={handleImport} className="hidden" ref={fileInputRef}/>
                    <button onClick={() => fileInputRef.current?.click()} className="w-full bg-blue-600 text-white p-3 rounded-lg hover:bg-blue-700 flex items-center justify-center space-x-2 rtl:space-x-reverse">
                        <ArrowUpTrayIcon className="w-6 h-6" /><span>اختر ملف للاستيراد</span>
                    </button>
                </div>
                <div className="bg-gray-800 p-6 rounded-lg">
                     <h3 className="text-lg font-bold mb-3 text-white">تصدير المنتجات</h3>
                     <p className="text-sm text-gray-400 mb-4">صدر القائمة الحالية للمنتجات إلى ملف JSON كنسخة احتياطية أو للمشاركة.</p>
                     <button onClick={handleExport} className="w-full bg-green-600 text-white p-3 rounded-lg hover:bg-green-700 flex items-center justify-center space-x-2 rtl:space-x-reverse">
                        <ArrowDownTrayIcon className="w-6 h-6" /><span>تصدير ملف المنتجات</span>
                    </button>
                </div>
            </div>
        </div>
    );
};

const SettingsView: React.FC<{
    settings: AppSettings;
    onUpdateSettings: (settings: AppSettings) => void;
}> = ({ settings, onUpdateSettings }) => {
    const [currentSettings, setCurrentSettings] = useState<AppSettings>(settings);

    const handleMaintenanceChange = (userType: keyof AppSettings['maintenanceMode'], value: boolean) => {
        setCurrentSettings(prev => ({
            ...prev,
            maintenanceMode: { ...prev.maintenanceMode, [userType]: value }
        }));
    };
    
    const handleDisabledPageChange = (userType: keyof AppSettings['disabledPages'], value: boolean) => {
        setCurrentSettings(prev => ({
            ...prev,
            disabledPages: { ...prev.disabledPages, [userType]: value }
        }));
    };

    return (
        <div className="p-4 sm:p-6">
            <h2 className="text-2xl font-bold mb-4 text-white">الإعدادات</h2>
            <div className="bg-gray-800 rounded-lg p-6 space-y-6">
                <div>
                    <h3 className="text-lg font-bold text-white mb-2">وضع الصيانة</h3>
                    <p className="text-sm text-gray-400 mb-4">عند تفعيل وضع الصيانة، لن يتمكن المستخدمون المختارون من تسجيل الدخول.</p>
                    <div className="space-y-2">
                        <label className="flex items-center space-x-3 rtl:space-x-reverse"><input type="checkbox" checked={currentSettings.maintenanceMode.guestCustomers} onChange={e => handleMaintenanceChange('guestCustomers', e.target.checked)} /><span>الزبائن السريعين</span></label>
                        <label className="flex items-center space-x-3 rtl:space-x-reverse"><input type="checkbox" checked={currentSettings.maintenanceMode.permanentCustomers} onChange={e => handleMaintenanceChange('permanentCustomers', e.target.checked)} /><span>الزبائن الثابتين</span></label>
                        <label className="flex items-center space-x-3 rtl:space-x-reverse"><input type="checkbox" checked={currentSettings.maintenanceMode.representatives} onChange={e => handleMaintenanceChange('representatives', e.target.checked)} /><span>المناديب</span></label>
                    </div>
                </div>
                <div className="border-t border-gray-700 pt-6">
                    <h3 className="text-lg font-bold text-white mb-2">تعطيل الصفحات</h3>
                    <p className="text-sm text-gray-400 mb-4">إخفاء أنواع معينة من الحسابات من صفحة تسجيل الدخول.</p>
                     <div className="space-y-2">
                        <label className="flex items-center space-x-3 rtl:space-x-reverse"><input type="checkbox" checked={currentSettings.disabledPages.guestCustomers} onChange={e => handleDisabledPageChange('guestCustomers', e.target.checked)} /><span>إخفاء تسجيل الزبائن السريعين</span></label>
                        <label className="flex items-center space-x-3 rtl:space-x-reverse"><input type="checkbox" checked={currentSettings.disabledPages.permanentCustomers} onChange={e => handleDisabledPageChange('permanentCustomers', e.target.checked)} /><span>إخفاء تسجيل الزبائن الثابتين</span></label>
                        <label className="flex items-center space-x-3 rtl:space-x-reverse"><input type="checkbox" checked={currentSettings.disabledPages.representatives} onChange={e => handleDisabledPageChange('representatives', e.target.checked)} /><span>إخفاء تسجيل المناديب</span></label>
                    </div>
                </div>
                <div className="flex justify-end pt-4">
                    <button onClick={() => onUpdateSettings(currentSettings)} className="bg-blue-600 text-white font-bold py-2 px-6 rounded-lg hover:bg-blue-700">حفظ الإعدادات</button>
                </div>
            </div>
        </div>
    );
};


// Fix: Added the main AdminDashboard component and exported it.
export const AdminDashboard: React.FC<AdminDashboardProps> = (props) => {
    const [view, setView] = useState<View>('dashboard');
    const [filter, setFilter] = useState<any>(null);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [isRepOrdersModalOpen, setIsRepOrdersModalOpen] = useState(false);
    const [selectedRepId, setSelectedRepId] = useState<string | undefined>(undefined);

    const handleNavigate = (newView: View, newFilter?: any) => {
        setView(newView);
        setFilter(newFilter);
        setIsSidebarOpen(false);
        if(newView === 'orders' && newFilter?.source === 'representative' && newFilter?.repId) {
            setSelectedRepId(newFilter.repId);
            setIsRepOrdersModalOpen(false);
        }
    };
    
    const openRepOrdersModal = () => {
        setSelectedRepId(undefined); // Reset rep filter
        setIsRepOrdersModalOpen(true);
    };

    const RepOrdersModal = () => (
        <Modal title="اختر مندوب لعرض طلباته" onClose={() => setIsRepOrdersModalOpen(false)} size="lg">
            <div className="space-y-2">
                {props.representatives.map(rep => (
                    <button 
                        key={rep.id} 
                        onClick={() => handleNavigate('orders', { source: 'representative', repId: rep.id })}
                        className="w-full text-right p-3 bg-gray-700 rounded-lg hover:bg-amber-900/50"
                    >
                        {rep.name}
                    </button>
                ))}
            </div>
        </Modal>
    );

    const renderView = () => {
        switch(view) {
            case 'products': return <ProductsView products={props.products} initialFilter={filter?.status || 'all'} onAddProduct={props.onAddProduct} onUpdateProduct={props.onUpdateProduct} onDeleteProduct={props.onDeleteProduct} onToggleProductStatus={props.onToggleProductStatus} onReorderProduct={props.onReorderProduct} />;
            case 'orders': return <OrdersView orders={props.orders} customers={props.customers} initialFilter={filter || { source: 'all' }} onUpdateOrderStatus={props.onUpdateOrderStatus} onDeleteOrder={props.onDeleteOrder} onUpdateOrderItems={props.onUpdateOrderItems} products={props.products} />;
            case 'customers': return <CustomersView customers={props.customers} orders={props.orders} payments={props.payments} initialFilter={filter?.type || 'all'} onNavigate={handleNavigate} onUpdateCustomer={props.onUpdateCustomer} onDeleteCustomer={props.onDeleteCustomer} />;
            case 'representatives': return <RepresentativesView representatives={props.representatives} orders={props.orders} payments={props.payments} customers={props.customers} onNavigate={handleNavigate} onAddRepresentative={props.onAddRepresentative} onUpdateRepresentative={props.onUpdateRepresentative} onDeleteRepresentative={props.onDeleteRepresentative} />;
            case 'payments': return <PaymentsView payments={props.payments} onUpdatePayment={props.onUpdatePayment} onDeletePayment={props.onDeletePayment} />;
            case 'conversations': return <ConversationsView messages={props.messages} initialUserId={filter?.userId} onSendMessage={props.onSendMessage} onDeleteConversation={props.onDeleteConversation} />;
            case 'notifications': return <NotificationsView notifications={props.notifications} onSendNotification={props.onSendNotification} onDeleteNotification={props.onDeleteNotification} />;
            case 'reports': return <ReportsView />;
            case 'data': return <DataView onImportProducts={props.onImportProducts} onShowSuccessMessage={props.onShowSuccessMessage} onShowErrorMessage={props.onShowErrorMessage} products={props.products} />;
            case 'settings': return <SettingsView settings={props.settings} onUpdateSettings={props.onUpdateSettings} />;
            case 'dashboard':
            default:
                return <DashboardView products={props.products} orders={props.orders} customers={props.customers} representatives={props.representatives} payments={props.payments} onNavigate={handleNavigate} onOpenRepOrdersModal={openRepOrdersModal} />;
        }
    };
    
    const NavLink: React.FC<{ icon: React.ReactNode; label: string; isActive: boolean; onClick: () => void; badge?: number; }> = ({ icon, label, isActive, onClick, badge }) => (
      <button onClick={onClick} className={`flex items-center w-full px-4 py-3 text-sm font-medium transition-colors duration-150 rounded-lg ${ isActive ? 'bg-amber-500 text-white' : 'text-gray-300 hover:bg-gray-700' } ${isSidebarOpen ? 'justify-start' : 'justify-center'}`}>
        {icon}
        {isSidebarOpen && <span className="ml-4 rtl:mr-4">{label}</span>}
        {isSidebarOpen && badge !== undefined && badge > 0 && (
          <span className="ml-auto rtl:mr-auto px-2 py-0.5 text-xs font-bold text-white bg-red-500 rounded-full">{badge}</span>
        )}
      </button>
    );

    return (
        <div className="flex h-screen bg-gray-900 text-gray-100" dir="rtl">
            {isRepOrdersModalOpen && <RepOrdersModal />}
            <aside className={`flex-shrink-0 bg-gray-800 transition-all duration-300 ${isSidebarOpen ? 'w-64' : 'w-20'}`}>
                <div className="py-4 text-gray-100 flex flex-col h-full">
                    <div className={`px-4 flex items-center ${isSidebarOpen ? 'justify-between' : 'justify-center'}`}>
                       {isSidebarOpen && <a href="#" className="text-lg font-bold text-amber-500">لوحة التحكم</a>}
                        <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 rounded-md hover:bg-gray-700">
                           <MenuIcon className="w-6 h-6"/>
                        </button>
                    </div>
                    <nav className="mt-6 flex-1 px-2 space-y-2">
                        <NavLink label="الرئيسية" icon={<ChartBarIcon className="w-6 h-6"/>} isActive={view === 'dashboard'} onClick={() => handleNavigate('dashboard')} />
                        <NavLink label="المنتجات" icon={<BoxIcon className="w-6 h-6"/>} isActive={view === 'products'} onClick={() => handleNavigate('products')} />
                        <NavLink label="الطلبات" icon={<ShoppingCartIcon className="w-6 h-6"/>} isActive={view === 'orders'} onClick={() => handleNavigate('orders')} badge={props.newOrdersCount} />
                        <NavLink label="الزبائن" icon={<UsersIcon className="w-6 h-6"/>} isActive={view === 'customers'} onClick={() => handleNavigate('customers')} />
                        <NavLink label="المناديب" icon={<UsersIcon className="w-6 h-6"/>} isActive={view === 'representatives'} onClick={() => handleNavigate('representatives')} />
                        <NavLink label="التسديدات" icon={<CurrencyDollarIcon className="w-6 h-6"/>} isActive={view === 'payments'} onClick={() => handleNavigate('payments')} />
                        <NavLink label="المحادثات" icon={<ChatBubbleIcon className="w-6 h-6"/>} isActive={view === 'conversations'} onClick={() => handleNavigate('conversations')} />
                        <NavLink label="الإشعارات" icon={<NotificationIcon className="w-6 h-6"/>} isActive={view === 'notifications'} onClick={() => handleNavigate('notifications')} />
                        <NavLink label="التقارير" icon={<ChartPieIcon className="w-6 h-6"/>} isActive={view === 'reports'} onClick={() => handleNavigate('reports')} />
                        <NavLink label="البيانات" icon={<CircleStackIcon className="w-6 h-6"/>} isActive={view === 'data'} onClick={() => handleNavigate('data')} />
                        <NavLink label="الإعدادات" icon={<Cog6ToothIcon className="w-6 h-6"/>} isActive={view === 'settings'} onClick={() => handleNavigate('settings')} />
                    </nav>
                    <div className="px-2 mt-auto">
                        <button onClick={props.onLogout} className={`flex items-center w-full px-4 py-3 text-sm font-medium transition-colors duration-150 rounded-lg text-red-400 hover:bg-red-900/30 ${isSidebarOpen ? 'justify-start' : 'justify-center'}`}>
                            <LogoutIcon className="w-6 h-6"/>
                            {isSidebarOpen && <span className="ml-4 rtl:mr-4">تسجيل الخروج</span>}
                        </button>
                    </div>
                </div>
            </aside>
            <div className="flex-1 flex flex-col overflow-hidden">
                <main className="flex-1 overflow-x-hidden overflow-y-auto bg-gray-900">
                    {renderView()}
                </main>
            </div>
        </div>
    );
};