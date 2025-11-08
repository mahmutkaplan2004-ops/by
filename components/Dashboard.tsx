import React, { useState, useRef, useEffect } from 'react';
import { Product, CartItem, Order, User, ProductSection, Notification, UserType, Customer, Message, Payment } from '../types';
import { ShoppingCartIcon, NotificationIcon, StatusIcon, LogoutIcon, ContactIcon, BackIcon, PlusIcon, MinusIcon, TrashIcon, CheckCircleIcon, XCircleIcon, SearchIcon, ChatBubbleIcon, CurrencyDollarIcon, PencilIcon, ChevronDownIcon, PaperClipIcon } from './Icons';

declare var html2canvas: any;

interface DashboardProps {
  user: User;
  products: Product[];
  orders: Order[];
  notifications: Notification[];
  messages: Message[];
  repPayments: Payment[];
  cart: CartItem[];
  shoppingForCustomer: Customer | null;
  lastPlacedOrder: Order | null;
  unreadNotificationsCount: number;
  unreadMessagesCount: number;
  onLogout: () => void;
  onAddToCart: (item: CartItem) => void;
  onUpdateCart: (productId: string, unit: CartItem['unit'], quantity: number) => void;
  onRemoveFromCart: (productId: string, unit: CartItem['unit']) => void;
  onPlaceOrder: (notes: string) => Promise<boolean>;
  onClearLastOrder: () => void;
  onStartShopping: (details: { storeName: string; address: string; phoneNumber: string; }) => void;
  onEndShopping: () => void;
  onSendMessage: (text?: string, imageUrl?: string) => void;
  onSubmitPayment: (payment: { amount: number; notes: string; storeName: string; }) => void;
  onUpdatePayment: (payment: Payment) => void;
  onMarkNotificationsAsRead: () => void;
  onMarkMessagesAsRead: () => void;
  showSuccessMessage: (message: string) => void;
  showErrorMessage: (message: string) => void;
}

type View = 'products' | 'cart' | 'orders' | 'notifications' | 'support' | 'payment' | 'orderConfirmation';

const LiveClock: React.FC<{ className?: string }> = ({ className }) => {
  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const timerId = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timerId);
  }, []);
  return <div className={`text-sm font-mono tracking-wider ${className}`}>{time.toLocaleTimeString('ar-EG')}</div>;
};

const ModifyPriceModal: React.FC<{ product: Product; onSetPrice: (productId: string, price: number) => void; onClose: () => void; }> = ({ product, onSetPrice, onClose }) => {
    const [newPrice, setNewPrice] = useState<number | ''>(product.cartonPrice);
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

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (typeof newPrice === 'number' && newPrice > 0) {
            onSetPrice(product.id, newPrice);
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div ref={modalRef} className="w-full max-w-md bg-gray-800 rounded-2xl shadow-xl overflow-hidden animate-bounce-in">
                <form onSubmit={handleSubmit} className="p-8">
                    <h2 className="text-2xl font-bold text-white mb-2">تعديل سعر المنتج</h2>
                    <p className="text-gray-300 mb-6">{`أدخل السعر الجديد لـ ${product.name} لهذا الزبون فقط.`}</p>
                    <div className="mb-4">
                        <label htmlFor="new-price" className="block mb-2 text-sm font-medium text-gray-300">السعر الجديد للكرتون</label>
                        <input
                            id="new-price"
                            type="number"
                            value={newPrice}
                            onChange={(e) => setNewPrice(e.target.value === '' ? '' : Number(e.target.value))}
                            className="w-full p-3 bg-gray-700 rounded-lg border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                            required
                            autoComplete="off"
                        />
                        <p className="text-xs text-gray-400 mt-1">السعر الأصلي: {product.cartonPrice.toLocaleString('ar-EG')} د.ع</p>
                    </div>
                    <div className="flex space-x-2 rtl:space-x-reverse">
                        <button type="button" onClick={onClose} className="w-full bg-gray-600 hover:bg-gray-700 text-white font-bold py-3 rounded-lg">إلغاء</button>
                        <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-lg">حفظ السعر</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

const ProductCard: React.FC<{
    product: Product;
    user: User;
    shoppingForCustomer: Customer | null;
    customPrice?: number;
    onAddToCart: (item: CartItem) => void;
    onModifyPrice: (product: Product) => void;
}> = ({ product, user, shoppingForCustomer, customPrice, onAddToCart, onModifyPrice }) => {
    const [quantity, setQuantity] = useState(1);
    const isRepWithoutMarket = user.type === UserType.REPRESENTATIVE && !shoppingForCustomer;

    const isPriceHiddenForUser =
      (user.type === UserType.CUSTOMER && (product.priceVisibility === 'hidden_customers' || product.priceVisibility === 'hidden_all')) ||
      (user.type === UserType.REPRESENTATIVE && (product.priceVisibility === 'hidden_reps' || product.priceVisibility === 'hidden_all'));

    const actualCartonPrice = customPrice ?? product.cartonPrice;

    const unitOptions: { value: CartItem['unit'], label: string, price: number, originalPrice?: number }[] = [];
    if (!isPriceHiddenForUser) {
        unitOptions.push({ value: 'carton', label: 'كرتون', price: actualCartonPrice, originalPrice: product.cartonPrice });
        if (product.allowHalfCarton) {
            unitOptions.push({ value: 'half-carton', label: 'نصف كرتون', price: actualCartonPrice / 2, originalPrice: product.cartonPrice / 2 });
        }
        if (product.allowPack && product.packPrice) {
            const customPackPrice = customPrice ? (product.packPrice / product.cartonPrice) * customPrice : product.packPrice;
            unitOptions.push({ value: 'pack', label: 'باكيت', price: customPackPrice, originalPrice: product.packPrice });
        }
    }

    const [selectedUnit, setSelectedUnit] = useState<CartItem['unit']>(unitOptions[0]?.value || 'carton');

    const handleAddToCartClick = () => {
        if (isRepWithoutMarket) {
            return;
        }

        if (isPriceHiddenForUser) {
             onAddToCart({
                productId: product.id,
                name: product.name,
                quantity: quantity,
                unit: 'carton', // Default to carton when price is hidden
                singlePrice: 0,
                totalPrice: 0,
                costPrice: product.costPriceCarton,
            });
            setQuantity(1);
            return;
        }

        const selectedOption = unitOptions.find(opt => opt.value === selectedUnit);
        if (!selectedOption || quantity <= 0) return;

        const isOverridden = typeof customPrice === 'number' && customPrice !== product.cartonPrice;

        let costPrice: number | undefined;
        if (product.costPriceCarton != null) {
            switch(selectedUnit) {
                case 'carton':
                    costPrice = product.costPriceCarton;
                    break;
                case 'half-carton':
                    costPrice = product.costPriceCarton / 2;
                    break;
                case 'pack':
                    if (product.costPricePack != null) {
                        costPrice = product.costPricePack;
                    } else if (product.packPrice != null) {
                        // Estimate pack cost price based on carton price ratio if pack cost is not provided
                        costPrice = (product.packPrice / product.cartonPrice) * product.costPriceCarton;
                    }
                    break;
            }
        }

        onAddToCart({
            productId: product.id,
            name: product.name,
            quantity: quantity,
            unit: selectedUnit,
            singlePrice: selectedOption.price,
            totalPrice: selectedOption.price * quantity,
            isPriceOverridden: isOverridden,
            originalSinglePrice: isOverridden ? selectedOption.originalPrice : undefined,
            costPrice: costPrice,
        });
        setQuantity(1);
    };

    const canModifyPrice = user.type === UserType.REPRESENTATIVE && !!shoppingForCustomer;

    return (
        <div className="bg-gray-800 rounded-xl shadow-lg overflow-hidden flex flex-col transition-transform transform hover:-translate-y-1">
            <img src={product.imageUrl} alt={product.name} className="w-full aspect-square object-cover" />
            <div className="p-3 flex flex-col flex-grow">
                <h3 className="font-bold text-base text-white flex-grow">{product.name}</h3>

                {isPriceHiddenForUser ? (
                    <div className="mt-1 flex-grow flex items-center justify-center bg-gray-700 rounded-md my-2">
                        <p className="text-sm text-gray-300 font-semibold p-2">السعر عند الطلب</p>
                    </div>
                ) : (
                    <div className="mt-1">
                        {customPrice ? (
                             <div className="flex items-baseline space-x-2 rtl:space-x-reverse">
                                <s className="text-xs text-red-400">{product.cartonPrice.toLocaleString('ar-EG')} د.ع</s>
                                <p className="text-base font-bold text-blue-400">{customPrice.toLocaleString('ar-EG')} د.ع</p>
                            </div>
                        ) : product.originalCartonPrice ? (
                            <div className="flex items-baseline space-x-2 rtl:space-x-reverse">
                                <s className="text-xs text-red-400">{product.originalCartonPrice.toLocaleString('ar-EG')} د.ع</s>
                                <p className="text-base font-bold text-green-400">{product.cartonPrice.toLocaleString('ar-EG')} د.ع</p>
                            </div>
                        ) : (
                            <p className="text-base font-bold text-gray-100">{product.cartonPrice.toLocaleString('ar-EG')} د.ع</p>
                        )}
                        <p className="text-xs text-gray-400">/ للكرتون</p>
                    </div>
                )}


                <div className="space-y-2 mt-auto pt-2">
                    {!isPriceHiddenForUser && unitOptions.length > 0 && (
                         <div>
                            <label htmlFor={`unit-${product.id}`} className="sr-only">الوحدة</label>
                            <select
                                id={`unit-${product.id}`}
                                value={selectedUnit}
                                onChange={(e) => setSelectedUnit(e.target.value as CartItem['unit'])}
                                className="w-full p-1.5 text-sm border border-gray-600 rounded-md bg-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                            >
                                {unitOptions.map(opt => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label} - {opt.price.toLocaleString('ar-EG')} د.ع
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                         <div className="flex items-center">
                            <button
                                onClick={() => setQuantity(q => Math.max(1, q - 1))}
                                className="p-1.5 rounded-full bg-gray-700 hover:bg-gray-600 transition-colors"
                                aria-label="Decrease quantity"
                            >
                                <MinusIcon className="w-4 h-4 text-gray-100" />
                            </button>
                            <span className="px-2 text-base font-bold w-10 text-center text-white" aria-live="polite">{quantity}</span>
                            <button
                                onClick={() => setQuantity(q => q + 1)}
                                className="p-1.5 rounded-full bg-gray-700 hover:bg-gray-600 transition-colors"
                                aria-label="Increase quantity"
                            >
                                <PlusIcon className="w-4 h-4 text-gray-100" />
                            </button>
                        </div>
                        {canModifyPrice && (
                            <button onClick={() => onModifyPrice(product)} className="p-2 rounded-lg bg-blue-900/30 text-blue-400 hover:bg-blue-800/50 transition-colors">
                                <PencilIcon className="w-4 h-4" />
                            </button>
                        )}
                        <button
                            onClick={handleAddToCartClick}
                            className={`flex-grow font-bold py-2 px-4 text-base rounded-lg transition-colors flex items-center justify-center space-x-2 rtl:space-x-reverse ${isRepWithoutMarket ? 'bg-gray-500 text-gray-300 cursor-not-allowed' : 'bg-amber-500 text-white hover:bg-amber-600'}`}
                            disabled={isRepWithoutMarket}
                            title={isRepWithoutMarket ? "الرجاء تحديد ماركت للزبون أولاً" : ''}
                        >
                            <ShoppingCartIcon className="w-5 h-5" />
                            <span className="hidden sm:inline">إضافة للسلة</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

const SectionTab: React.FC<{
    name: string;
    section: ProductSection | 'all';
    selectedSection: ProductSection | 'all';
    onClick: (section: ProductSection | 'all') => void;
}> = ({ name, section, selectedSection, onClick }) => (
    <button onClick={() => onClick(section)} className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-colors ${selectedSection === section ? 'bg-amber-500 text-white' : 'bg-gray-700 text-gray-200 hover:bg-amber-900/30'}`}>
        {name}
    </button>
);

const ProductListView: React.FC<{
    products: Product[];
    user: User;
    shoppingForCustomer: Customer | null;
    customPrices: Record<string, number>;
    onAddToCart: (item: CartItem) => void;
    onModifyPrice: (product: Product) => void;
}> = ({ products, user, shoppingForCustomer, customPrices, onAddToCart, onModifyPrice }) => {
    const [selectedSection, setSelectedSection] = useState<ProductSection | 'all'>('all');
    const [searchTerm, setSearchTerm] = useState('');

    const sectionFilteredProducts = selectedSection === 'all'
        ? products
        : products.filter(p => p.section === selectedSection);

    const filteredProducts = searchTerm.trim() === ''
        ? sectionFilteredProducts
        : sectionFilteredProducts.filter(p => 
            p.name.toLowerCase().includes(searchTerm.trim().toLowerCase())
        );
    
    return (
        <div>
            <div className="sticky top-[84px] sm:top-[68px] z-10 bg-gray-900 pt-4 pb-2 shadow-sm">
                <div className="px-4">
                    <div className="relative">
                        <span className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none">
                            <SearchIcon className="h-5 w-5 text-gray-400" />
                        </span>
                        <input
                            type="text"
                            placeholder="ابحث عن منتج بالاسم..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full p-3 pr-12 text-white bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 placeholder-gray-400"
                            autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false"
                        />
                    </div>
                </div>
                <div className="px-4 pt-4">
                    <div className="flex space-x-2 overflow-x-auto pb-2 -ml-2 rtl:ml-0 rtl:-mr-2">
                        <SectionTab name="الكل" section='all' selectedSection={selectedSection} onClick={setSelectedSection} />
                        {Object.values(ProductSection).map(s => <SectionTab key={s} name={s} section={s} selectedSection={selectedSection} onClick={setSelectedSection} />)}
                    </div>
                </div>
            </div>
            <div className="p-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {filteredProducts.length > 0 ? 
                    filteredProducts.map(p => <ProductCard key={p.id} product={p} user={user} shoppingForCustomer={shoppingForCustomer} customPrice={customPrices[p.id]} onAddToCart={onAddToCart} onModifyPrice={onModifyPrice} />) :
                    (
                        <div className="col-span-full text-center py-12">
                            <p className="text-gray-400 text-lg">لا توجد منتجات تطابق بحثك.</p>
                        </div>
                    )
                }
            </div>
        </div>
    );
};

const MarketInfoModal: React.FC<{ onSubmit: (details: any) => void, onClose: () => void }> = ({ onSubmit, onClose }) => {
    const [customerDetails, setCustomerDetails] = useState({ storeName: '', address: '', phoneNumber: '' });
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

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSubmit(customerDetails);
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div ref={modalRef} className="w-full max-w-md bg-gray-800 rounded-2xl shadow-xl overflow-hidden animate-bounce-in">
                <div className="p-8">
                    <h2 className="text-3xl font-bold text-center text-white mb-2">بدء التسوق لزبون</h2>
                    <p className="text-center text-gray-400 mb-8">أدخل معلومات الماركت للبدء.</p>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label htmlFor="marketInfoStoreName" className="block mb-2 text-sm font-medium text-gray-300">اسم الماركت</label>
                            <input
                                id="marketInfoStoreName"
                                type="text"
                                className="w-full p-3 bg-gray-700 rounded-lg border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                                value={customerDetails.storeName}
                                onChange={(e) => setCustomerDetails({ ...customerDetails, storeName: e.target.value })}
                                required
                                autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false"
                            />
                        </div>
                        <div>
                            <label htmlFor="marketInfoAddress" className="block mb-2 text-sm font-medium text-gray-300">العنوان</label>
                            <input
                                id="marketInfoAddress"
                                type="text"
                                className="w-full p-3 bg-gray-700 rounded-lg border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                                value={customerDetails.address}
                                onChange={(e) => setCustomerDetails({ ...customerDetails, address: e.target.value })}
                                required
                                autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false"
                            />
                        </div>
                        <div>
                            <label htmlFor="marketInfoPhone" className="block mb-2 text-sm font-medium text-gray-300">رقم الهاتف</label>
                            <input
                                id="marketInfoPhone"
                                type="tel"
                                className="w-full p-3 bg-gray-700 rounded-lg border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                                value={customerDetails.phoneNumber}
                                onChange={(e) => setCustomerDetails({ ...customerDetails, phoneNumber: e.target.value })}
                                required
                                autoComplete="off"
                            />
                        </div>
                        <div className="flex space-x-4 rtl:space-x-reverse pt-4">
                           <button type="button" onClick={onClose} className="w-full bg-gray-600 hover:bg-gray-700 text-white font-bold py-3 px-4 rounded-lg transition-colors">
                                إلغاء
                            </button>
                            <button type="submit" className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-3 px-4 rounded-lg transition-transform duration-200 transform hover:scale-105">
                                ابدأ التسوق
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

const HeaderButton: React.FC<{icon: React.ReactNode, label: string, onClick: () => void, count?: number, isDanger?: boolean}> = ({icon, label, onClick, count, isDanger}) => (
    <button onClick={onClick} className={`relative p-2 rounded-full transition-colors ${isDanger ? 'text-gray-300 hover:bg-red-900/30 hover:text-red-400' : 'text-gray-300 hover:bg-gray-700'}`}>
        {icon}
        {count !== undefined && count > 0 && (
            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">{count}</span>
        )}
        <span className="sr-only">{label}</span>
    </button>
);

const Header: React.FC<{
    user: User;
    totalCartItems: number;
    unreadNotificationsCount: number;
    unreadMessagesCount: number;
    onSetView: (view: View) => void;
    onSetMarketModalOpen: (isOpen: boolean) => void;
    onLogout: () => void;
}> = ({ user, totalCartItems, unreadNotificationsCount, unreadMessagesCount, onSetView, onSetMarketModalOpen, onLogout }) => {
    return (
    <header className="bg-gray-800 shadow-md sticky top-0 z-20">
      <div className="container mx-auto px-2 sm:px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-4 sm:gap-0">
        <div className="flex items-center space-x-4 rtl:space-x-reverse">
            <h1 className="text-xl sm:text-2xl font-bold text-amber-500">مكتب القبلان</h1>
            <LiveClock className="text-gray-400 hidden sm:block" />
        </div>
        <div className="flex items-center space-x-1 sm:space-x-2">
            {user.type === UserType.REPRESENTATIVE && (
                <button 
                  onClick={() => onSetMarketModalOpen(true)} 
                  className="bg-amber-500 text-white font-bold py-2 px-3 sm:px-4 rounded-lg hover:bg-amber-600 transition-colors flex items-center space-x-2 rtl:space-x-reverse text-sm sm:text-base"
                >
                  <ContactIcon className="w-5 h-5" />
                  <span className="hidden sm:inline">تسوق لزبون</span>
                </button>
            )}
            <HeaderButton icon={<ShoppingCartIcon className="w-6 h-6"/>} label="سلة التسوق" count={totalCartItems} onClick={() => onSetView('cart')} />
            <HeaderButton icon={<NotificationIcon className="w-6 h-6"/>} label="الإشعارات" count={unreadNotificationsCount} onClick={() => onSetView('notifications')} />
            <HeaderButton icon={<StatusIcon className="w-6 h-6"/>} label="حالة الطلبات" onClick={() => onSetView('orders')} />
            <HeaderButton icon={<ChatBubbleIcon className="w-6 h-6"/>} label="الدعم" count={unreadMessagesCount} onClick={() => onSetView('support')} />
            {user.type === UserType.REPRESENTATIVE && (
                <HeaderButton icon={<CurrencyDollarIcon className="w-6 h-6"/>} label="تسديد" onClick={() => onSetView('payment')} />
            )}
            <HeaderButton icon={<LogoutIcon className="w-6 h-6"/>} label="تسجيل الخروج" onClick={onLogout} isDanger={true} />
        </div>
      </div>
    </header>
)};

const BackToShoppingButton: React.FC<{ onClick: () => void, className?: string }> = ({ onClick, className }) => {
    return (
        <button
            onClick={onClick}
            className={`inline-flex items-center space-x-2 rtl:space-x-reverse text-amber-400 font-semibold hover:text-amber-300 transition-colors ${className}`}
        >
            <BackIcon className="w-5 h-5 transform rotate-180" />
            <span>العودة إلى التسوق</span>
        </button>
    );
};

const CartView: React.FC<{
    cart: CartItem[];
    user: User;
    shoppingForCustomer: Customer | null;
    onUpdateCart: (productId: string, unit: CartItem['unit'], quantity: number) => void;
    onRemoveFromCart: (productId: string, unit: CartItem['unit']) => void;
    onPlaceOrder: (notes: string) => Promise<boolean>;
    onSetView: (view: View) => void;
}> = ({ cart, user, shoppingForCustomer, onUpdateCart, onRemoveFromCart, onPlaceOrder, onSetView }) => {
    const totalAmount = cart.reduce((sum, item) => sum + item.totalPrice, 0);
    const [orderNotes, setOrderNotes] = useState('');
    
    const translateUnit = (unit: CartItem['unit']): string => {
        switch (unit) {
            case 'carton': return 'كرتون';
            case 'half-carton': return 'نصف كرتون';
            case 'pack': return 'باكيت';
            default: return unit;
        }
    };

    const handleWhatsAppAndPlaceOrder = async () => {
        if (cart.length === 0) return;

        // Capture current state before it's cleared by onPlaceOrder
        const orderCart = [...cart];
        const orderCustomer = shoppingForCustomer;
        const orderUser = user;
        const currentOrderNotes = orderNotes;
        const currentTotalAmount = totalAmount;

        const success = await onPlaceOrder(currentOrderNotes);
        if (!success) return;

        const customerName = (orderUser.type === UserType.REPRESENTATIVE && orderCustomer) ? orderCustomer.storeName : orderUser.name;
        
        const openWhatsAppWithTextFallback = () => {
            let header = `*طلبية جديدة من ${customerName}*\n`;
            if (orderUser.type === UserType.REPRESENTATIVE) {
                header = header.concat(`_(بواسطة المندوب ${orderUser.name})_\n\n`);
            }
            const itemsText = orderCart.map(item =>
                `*- ${item.name}* (${translateUnit(item.unit)})\n   الكمية: ${item.quantity}\n   السعر: ${item.singlePrice === 0 ? 'يحدد لاحقاً' : item.totalPrice.toLocaleString('ar-EG') + ' د.ع'}`
            ).join('\n\n');
            const notesText = currentOrderNotes.trim() ? `\n\n*ملاحظات:*\n${currentOrderNotes.trim()}` : '';
            const footer = `\n\n*المجموع الكلي: ${currentTotalAmount.toLocaleString('ar-EG')} د.ع*`;
            const message = header + itemsText + notesText + footer;
            const whatsappUrl = `https://wa.me/9647510271037?text=${encodeURIComponent(message)}`;
            window.open(whatsappUrl, '_blank');
        };

        const invoiceEl = document.createElement('div');
        invoiceEl.style.position = 'absolute';
        invoiceEl.style.left = '-9999px';
        invoiceEl.style.width = '400px';
        invoiceEl.style.padding = '20px';
        invoiceEl.style.backgroundColor = 'white';
        invoiceEl.style.fontFamily = "'Cairo', sans-serif";
        invoiceEl.style.direction = 'rtl';
        invoiceEl.style.color = '#333';

        const repName = orderUser.type === UserType.REPRESENTATIVE ? `<p style="margin: 2px 0;"><strong>بواسطة المندوب:</strong> ${orderUser.name}</p>` : '';

        const itemsHtml = orderCart.map(item => `
            <tr>
                <td style="padding: 10px 8px; border-bottom: 1px solid #eee; font-weight: 600;">${item.name} <span style="font-weight: 400; font-size: 12px; color: #666;">(${translateUnit(item.unit)})</span></td>
                <td style="padding: 10px 8px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity.toLocaleString('ar-EG')}</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid #eee; text-align: left; font-weight: 600; color: #166534;">${item.singlePrice === 0 ? 'يحدد لاحقاً' : item.totalPrice.toLocaleString('ar-EG')}</td>
            </tr>
        `).join('');

        const notesHtml = currentOrderNotes.trim() ? `
            <div style="margin-top: 20px; padding: 10px; background-color: #fffbeb; border: 1px solid #fef3c7; border-radius: 5px;">
                <h4 style="margin: 0 0 5px 0; font-size: 14px; font-weight: bold; color: #b45309;">ملاحظات:</h4>
                <p style="margin: 0; font-size: 13px; white-space: pre-wrap; color: #333;">${currentOrderNotes.trim()}</p>
            </div>
        ` : '';

        invoiceEl.innerHTML = `
            <div style="text-align: center; margin-bottom: 20px; border-bottom: 2px solid #eee; padding-bottom: 15px;">
                <h2 style="margin: 0; font-size: 28px; font-weight: 700; color: #b45309;">مكتب القبلان</h2>
                <p style="margin: 5px 0 0 0; font-size: 16px; color: #555;">فاتورة طلب جديد</p>
            </div>
            <div style="font-size: 13px; margin-bottom: 20px; color: #333;">
                <p style="margin: 2px 0;"><strong>الزبون:</strong> ${customerName}</p>
                ${repName}
                <p style="margin: 2px 0;"><strong>التاريخ:</strong> ${new Date().toLocaleString('ar-EG')}</p>
            </div>
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                <thead>
                    <tr>
                        <th style="padding: 8px; border-bottom: 2px solid #333; text-align: right;">الصنف</th>
                        <th style="padding: 8px; border-bottom: 2px solid #333; text-align: center;">الكمية</th>
                        <th style="padding: 8px; border-bottom: 2px solid #333; text-align: left;">السعر</th>
                    </tr>
                </thead>
                <tbody>${itemsHtml}</tbody>
            </table>
            <div style="margin-top: 20px; text-align: left;">
                <div style="display: inline-block; padding: 12px; background-color: #f3f4f6; border-radius: 6px;">
                     <p style="margin: 0; font-size: 18px; font-weight: 700; color: #333;">
                        <span style="font-weight: normal; color: #555;">المجموع الكلي:</span> ${currentTotalAmount.toLocaleString('ar-EG')} د.ع
                    </p>
                </div>
            </div>
            ${notesHtml}
        `;
        document.body.appendChild(invoiceEl);

        try {
            const canvas = await html2canvas(invoiceEl, { scale: 2 });
            canvas.toBlob(async (blob) => {
                if (blob && navigator.share) {
                    const file = new File([blob], 'order.png', { type: 'image/png' });
                    const shareData = { files: [file], title: `طلب من ${customerName}` };
                    if (navigator.canShare && navigator.canShare(shareData)) {
                        try {
                            await navigator.share(shareData);
                        } catch (err) {
                            console.error("Share failed:", err);
                            openWhatsAppWithTextFallback(); // Fallback if user cancels or there's an error
                        }
                    } else {
                        openWhatsAppWithTextFallback();
                    }
                } else {
                    openWhatsAppWithTextFallback();
                }
                document.body.removeChild(invoiceEl);
            }, 'image/png');
        } catch (error) {
            console.error('Error generating image:', error);
            openWhatsAppWithTextFallback();
            document.body.removeChild(invoiceEl);
        }
    };
    
    return (
      <div className="p-4 md:p-8">
        <div className="flex justify-between items-center mb-6">
            <h2 className="text-3xl font-bold text-white">سلة التسوق</h2>
            {cart.length > 0 && <BackToShoppingButton onClick={() => onSetView('products')} />}
        </div>
        {cart.length === 0 ? (
          <div className="text-center bg-gray-800 rounded-lg shadow py-12">
            <p className="text-gray-400 text-xl mb-6">سلة التسوق فارغة.</p>
            <BackToShoppingButton onClick={() => onSetView('products')} className="bg-amber-500 text-white py-3 px-6 rounded-lg hover:bg-amber-600 hover:text-white" />
          </div>
        ) : (
          <div className="bg-gray-800 rounded-lg shadow-lg overflow-hidden text-gray-100">
            {/* Desktop Table */}
            <table className="w-full text-right hidden sm:table">
              <thead className="bg-gray-700">
                <tr className="text-sm text-gray-200">
                  <th className="p-3 font-semibold text-right">المنتج</th>
                  <th className="p-3 font-semibold text-center">الكمية</th>
                  <th className="p-3 font-semibold text-right">سعر المفرد</th>
                  <th className="p-3 font-semibold text-left">الإجمالي</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {cart.map(item => (
                  <tr key={item.productId+item.unit} className="border-b border-gray-700 last:border-b-0">
                    <td className="p-3 align-middle">
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-xs text-gray-400">{translateUnit(item.unit)}</p>
                    </td>
                    <td className="p-3 text-center align-middle">
                      <div className="flex items-center justify-center">
                        <button onClick={() => onUpdateCart(item.productId, item.unit, item.quantity - 1)} className="p-1 rounded-full bg-gray-700 hover:bg-gray-600"><MinusIcon className="w-4 h-4 text-gray-100" /></button>
                        <span className="px-3 font-mono">{item.quantity.toLocaleString('ar-EG')}</span>
                        <button onClick={() => onUpdateCart(item.productId, item.unit, item.quantity + 1)} className="p-1 rounded-full bg-gray-700 hover:bg-gray-600"><PlusIcon className="w-4 h-4 text-gray-100" /></button>
                      </div>
                    </td>
                    <td className="p-3 align-middle">
                        {item.singlePrice === 0 ? ( <span className="text-gray-400 font-semibold">يحدد لاحقاً</span> ) : 
                        item.isPriceOverridden ? (
                            <div>
                                <span className="font-bold text-blue-400">{item.singlePrice.toLocaleString('ar-EG')} د.ع</span>
                                <s className="text-xs text-red-400 block">{item.originalSinglePrice?.toLocaleString('ar-EG')} د.ع</s>
                            </div>
                        ) : ( <span>{item.singlePrice.toLocaleString('ar-EG')} د.ع</span> )}
                    </td>
                    <td className="p-3 text-left font-bold align-middle">
                         {item.singlePrice === 0 ? ( <span className="text-gray-400 font-semibold">يحدد لاحقاً</span> ) : (
                          <>
                            {item.totalPrice.toLocaleString('ar-EG')} د.ع
                            {item.isPriceOverridden && <span className="text-xs font-normal text-blue-400 block">(سعر خاص)</span>}
                          </>
                        )}
                    </td>
                    <td className="p-3 align-middle">
                      <button onClick={() => onRemoveFromCart(item.productId, item.unit)} className="text-red-400 hover:text-red-300 p-1"><TrashIcon className="w-5 h-5"/></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Mobile Cards */}
            <div className="sm:hidden divide-y divide-gray-700">
                {cart.map(item => (
                    <div key={item.productId+item.unit} className="p-4 space-y-3">
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="font-semibold">{item.name}</p>
                                <p className="text-sm text-gray-400">{translateUnit(item.unit)}</p>
                            </div>
                            <button onClick={() => onRemoveFromCart(item.productId, item.unit)} className="text-red-400 hover:text-red-300 p-1 -mt-1 -mr-1"><TrashIcon className="w-5 h-5"/></button>
                        </div>
                        <div className="flex items-end justify-between">
                            <div className="flex items-center">
                                <button onClick={() => onUpdateCart(item.productId, item.unit, item.quantity - 1)} className="p-2 rounded-full bg-gray-700 hover:bg-gray-600"><MinusIcon className="w-4 h-4 text-gray-100" /></button>
                                <span className="px-4 font-mono text-lg">{item.quantity.toLocaleString('ar-EG')}</span>
                                <button onClick={() => onUpdateCart(item.productId, item.unit, item.quantity + 1)} className="p-2 rounded-full bg-gray-700 hover:bg-gray-600"><PlusIcon className="w-4 h-4 text-gray-100" /></button>
                            </div>
                            <div className="text-left">
                                <p className="font-bold text-lg">
                                  {item.singlePrice === 0 ? ( <span className="text-gray-400">يحدد لاحقاً</span> ) : ( `${item.totalPrice.toLocaleString('ar-EG')} د.ع` )}
                                </p>
                                <p className="text-sm text-gray-400">
                                    {item.singlePrice > 0 && `${item.quantity.toLocaleString('ar-EG')} × ${item.singlePrice.toLocaleString('ar-EG')}`}
                                </p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
            
            <div className="p-4 border-t border-gray-700">
                <label htmlFor="orderNotes" className="block mb-2 font-semibold text-gray-200">ملاحظات إضافية (اختياري)</label>
                <textarea
                    id="orderNotes"
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="مثال: يرجى الاتصال قبل الوصول..."
                    className="w-full p-2 border border-gray-600 rounded-md bg-gray-700 text-white placeholder-gray-400"
                    rows={3}
                    autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false"
                />
            </div>
            <div className="p-4 bg-gray-700 flex flex-col sm:flex-row justify-between items-center gap-4">
              <div className="text-xl font-bold text-white">المجموع الكلي: <span className="text-green-500">{totalAmount.toLocaleString('ar-EG')} د.ع</span></div>
              <div className="flex space-x-3 w-full sm:w-auto">
                 <button onClick={handleWhatsAppAndPlaceOrder} className="flex-1 bg-green-500 hover:bg-green-600 text-white font-bold py-3 px-4 rounded-lg transition-colors flex items-center justify-center space-x-2 rtl:space-x-reverse">
                    <span>إرسال الطلب عبر واتساب</span>
                 </button>
                 <button onClick={() => onPlaceOrder(orderNotes)} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-lg transition-colors">
                    إتمام عملية الشراء
                 </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
};

const OrderDetailsView: React.FC<{ order: Order }> = ({ order }) => {
    const translateUnit = (unit: CartItem['unit']): string => {
        switch (unit) {
            case 'carton': return 'كرتون';
            case 'half-carton': return 'نصف كرتون';
            case 'pack': return 'باكيت';
            default: return unit;
        }
    };
    return (
    <div className="p-4 bg-gray-700 text-gray-100">
        <h4 className="font-bold mb-2">تفاصيل الفاتورة:</h4>
        {/* Mobile View */}
        <div className="sm:hidden space-y-2">
            {order.items.map(item => (
                <div key={item.productId + item.unit} className="p-2 bg-gray-800 rounded border border-gray-600 flex justify-between items-center">
                    <div>
                        <p className="font-semibold">{item.name}</p>
                        <p className="text-sm text-gray-400">{item.quantity.toLocaleString('ar-EG')} {translateUnit(item.unit)}</p>
                    </div>
                    <p className="font-semibold">
                      {item.totalPrice.toLocaleString('ar-EG')} د.ع
                      {item.isPriceOverridden && <span className="text-xs font-normal text-blue-400 block">(سعر خاص)</span>}
                    </p>
                </div>
            ))}
        </div>
        {/* Desktop View */}
        <div className="overflow-x-auto rounded-lg border border-gray-600 hidden sm:block">
            <table className="w-full text-right text-sm">
                <thead className="bg-gray-700">
                    <tr>
                        <th className="p-2">المنتج</th>
                        <th className="p-2 text-center">الكمية</th>
                        <th className="p-2 text-center">الوحدة</th>
                        <th className="p-2 text-left">الإجمالي</th>
                    </tr>
                </thead>
                <tbody>
                    {order.items.map(item => (
                        <tr key={item.productId + item.unit} className="border-b border-gray-700 last:border-b-0 bg-gray-800">
                            <td className="p-2">{item.name}</td>
                            <td className="p-2 text-center">{item.quantity.toLocaleString('ar-EG')}</td>
                            <td className="p-2 text-center">{translateUnit(item.unit)}</td>
                            <td className="p-2 text-left font-semibold">
                                {item.totalPrice.toLocaleString('ar-EG')} د.ع
                                {item.isPriceOverridden && <span className="text-xs font-normal text-blue-400 block">(سعر خاص)</span>}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
        {order.notes && (
            <div className="mt-4">
                <h5 className="font-bold">ملاحظات إضافية:</h5>
                <p className="p-2 bg-yellow-900/30 rounded-md text-gray-200 whitespace-pre-wrap">{order.notes}</p>
            </div>
        )}
    </div>
)};


const OrdersView: React.FC<{ orders: Order[]; onSetView: (view: View) => void }> = ({ orders, onSetView }) => {
    const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

    const toggleOrderDetails = (orderId: string) => {
        setExpandedOrderId(prevId => (prevId === orderId ? null : orderId));
    };

    return (
        <div className="p-4 md:p-8">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-3xl font-bold text-white">سجل الفواتير</h2>
                <BackToShoppingButton onClick={() => onSetView('products')} />
            </div>
            {orders.length === 0 ? (
                <div className="text-center bg-gray-800 rounded-lg shadow py-12">
                    <p className="text-gray-400 text-xl">لا توجد فواتير سابقة.</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {orders.map(order => (
                        <div key={order.id} className="bg-gray-800 rounded-lg shadow-lg overflow-hidden">
                           <div className="p-4 cursor-pointer hover:bg-gray-700" onClick={() => toggleOrderDetails(order.id)}>
                               <div className="flex flex-col sm:flex-row justify-between sm:items-center">
                                   <div>
                                       <p className="font-bold text-white">{`فاتورة #${order.id.slice(0, 8)}`}</p>
                                       <p className="text-sm text-gray-400">{new Date(order.timestamp).toLocaleDateString('ar-EG')}</p>
                                   </div>
                                   <div className="flex items-center gap-4 mt-2 sm:mt-0">
                                        <p className="font-semibold text-green-500 text-lg">{order.totalAmount.toLocaleString('ar-EG')} د.ع</p>
                                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${order.status === 'تم التوصيل' ? 'bg-green-800 text-green-100' : order.status === 'ملغي' ? 'bg-red-800 text-red-100' : 'bg-yellow-800 text-yellow-100'}`}>
                                            {order.status}
                                        </span>
                                        <ChevronDownIcon className={`w-5 h-5 text-gray-400 transform transition-transform ${expandedOrderId === order.id ? 'rotate-180' : ''}`} />
                                   </div>
                               </div>
                           </div>
                            {expandedOrderId === order.id && <OrderDetailsView order={order} />}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};


const NotificationsView: React.FC<{ notifications: Notification[]; onSetView: (view: View) => void }> = ({ notifications, onSetView }) => {
    return (
        <div className="p-4 md:p-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-3xl font-bold text-white">الإشعارات</h2>
            <BackToShoppingButton onClick={() => onSetView('products')} />
          </div>
          {notifications.length === 0 ? (
            <p className="text-center text-gray-400 text-xl py-10">لا توجد إشعارات جديدة.</p>
          ) : (
            <div className="space-y-4">
              {notifications.map(n => (
                <div key={n.id} className="bg-gray-800 rounded-lg shadow p-4">
                  <p className="text-gray-100">{n.message}</p>
                  <p className="text-sm text-gray-400 mt-2">{new Date(n.timestamp).toLocaleString('ar-EG')}</p>
                </div>
              ))}
            </div>
          )}
        </div>
    );
};

const SupportView: React.FC<{
  user: User;
  messages: Message[];
  onSendMessage: (text?: string, imageUrl?: string) => void;
  onSetView: (view: View) => void;
  showSuccessMessage: (message: string) => void;
  showErrorMessage: (message: string) => void;
}> = ({ user, messages, onSendMessage, onSetView, showSuccessMessage, showErrorMessage }) => {
  const [text, setText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const draftKey = `support_draft_${user.id}`;
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const savedDraft = localStorage.getItem(draftKey);
    if (savedDraft) {
      setText(savedDraft);
    }
  }, [draftKey]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSaveDraft = () => {
    localStorage.setItem(draftKey, text);
    showSuccessMessage("تم حفظ المسودة بنجاح");
  };

  const handleImageSend = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        onSendMessage(undefined, reader.result as string);
    };
    reader.readAsDataURL(file);
    e.target.value = ''; // Reset file input
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim()) {
      onSendMessage(text);
      setText('');
      localStorage.removeItem(draftKey);
    }
  };

  return (
    <div className="p-4 md:p-8 h-full flex flex-col">
       <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-bold text-white">الدعم</h2>
        <BackToShoppingButton onClick={() => onSetView('products')} />
      </div>
      <div className="flex-1 bg-gray-800 rounded-lg shadow-lg flex flex-col">
        <div className="flex-1 p-4 overflow-y-auto space-y-4">
          {messages.map(msg => (
            <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-xs md:max-w-md p-3 rounded-xl ${msg.sender === 'user' ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-100'}`}>
                 {msg.imageUrl && <img src={msg.imageUrl} alt="attachment" className="rounded-lg max-w-full h-auto mb-2" />}
                 {msg.text && <p className="break-words" dangerouslySetInnerHTML={{ __html: msg.text.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer" class="text-blue-200 underline">$1</a>') }} />}
                <p className={`text-xs mt-1 ${msg.sender === 'user' ? 'text-blue-100' : 'text-gray-400'}`}>{new Date(msg.timestamp).toLocaleTimeString('ar-EG')}</p>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
        <div className="p-4 bg-gray-700 border-t border-gray-600">
          <form onSubmit={handleSubmit} className="flex space-x-3 rtl:space-x-reverse">
            <input type="file" ref={fileInputRef} onChange={handleImageSend} accept="image/*" className="hidden" />
            <button type="button" onClick={() => fileInputRef.current?.click()} className="p-3 bg-gray-600 text-gray-100 rounded-lg hover:bg-gray-500 transition-colors">
                <PaperClipIcon className="w-5 h-5"/>
            </button>
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="اكتب رسالتك هنا..."
              className="flex-1 p-2 border border-gray-600 rounded-lg bg-gray-800 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-400"
              autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false"
            />
            <button
              type="button"
              onClick={handleSaveDraft}
              className="bg-gray-500 text-white font-semibold px-6 py-2 rounded-lg hover:bg-gray-600 transition-colors hidden sm:block">
              حفظ
            </button>
            <button type="submit" className="bg-blue-600 text-white font-semibold px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors">
              إرسال
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

const PaymentView: React.FC<{ 
    payments: Payment[]; 
    onSubmit: (payment: { amount: number; notes: string; storeName: string }) => void;
    onUpdate: (payment: Payment) => void;
    onSetView: (view: View) => void;
}> = ({ payments, onSubmit, onUpdate, onSetView }) => {
    const [amount, setAmount] = useState<number | ''>('');
    const [notes, setNotes] = useState('');
    const [storeName, setStoreName] = useState('');
    const [editingPayment, setEditingPayment] = useState<Payment | null>(null);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (amount && storeName.trim()) {
            onSubmit({ amount: Number(amount), notes, storeName });
            setAmount('');
            setNotes('');
            setStoreName('');
        }
    };
    
    const handleUpdate = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingPayment && amount && storeName.trim()) {
            onUpdate({ ...editingPayment, amount: Number(amount), notes, customerName: storeName });
            setEditingPayment(null);
            setAmount('');
            setNotes('');
            setStoreName('');
        }
    }
    
    const startEditing = (p: Payment) => {
        setEditingPayment(p);
        setAmount(p.amount);
        setNotes(p.notes);
        setStoreName(p.customerName);
    }

    const cancelEditing = () => {
        setEditingPayment(null);
        setAmount('');
        setNotes('');
        setStoreName('');
    }

    return (
        <div className="p-4 md:p-8">
             <div className="flex justify-between items-center mb-6">
                <h2 className="text-3xl font-bold text-white">{editingPayment ? "تعديل التسديد" : "تسجيل دفعة جديدة"}</h2>
                <BackToShoppingButton onClick={() => onSetView('products')} />
            </div>
            <div className="max-w-xl mx-auto bg-gray-800 rounded-lg shadow-lg p-6">
                <form onSubmit={editingPayment ? handleUpdate : handleSubmit} className="space-y-4">
                    <div>
                        <label htmlFor="paymentStoreName" className="block mb-2 text-sm font-medium text-gray-300">اسم الماركت</label>
                        <input
                            id="paymentStoreName"
                            type="text"
                            value={storeName}
                            onChange={(e) => setStoreName(e.target.value)}
                            className="w-full p-3 bg-gray-700 rounded-lg border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-amber-500 placeholder-gray-400"
                            required
                            autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false"
                        />
                    </div>
                    <div>
                        <label htmlFor="paymentAmount" className="block mb-2 text-sm font-medium text-gray-300">المبلغ المسدد</label>
                        <input
                            id="paymentAmount"
                            type="number"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value === '' ? '' : Number(e.target.value))}
                            className="w-full p-3 bg-gray-700 rounded-lg border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                            required
                            autoComplete="off"
                        />
                    </div>
                    <div>
                         <label htmlFor="paymentNotes" className="block mb-2 text-sm font-medium text-gray-300">ملاحظات (اختياري)</label>
                        <textarea
                            id="paymentNotes"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            rows={3}
                            className="w-full p-3 bg-gray-700 rounded-lg border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-amber-500 placeholder-gray-400"
                            autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false"
                        />
                    </div>
                    <div className="flex space-x-3 rtl:space-x-reverse pt-2">
                         {editingPayment && (
                            <button type="button" onClick={cancelEditing} className="w-full bg-gray-600 hover:bg-gray-700 text-white font-bold py-3 px-4 rounded-lg transition-colors">
                                إلغاء
                            </button>
                         )}
                         <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-lg transition-colors">
                            {editingPayment ? 'حفظ التعديلات' : 'تسجيل الدفعة'}
                         </button>
                    </div>
                </form>
            </div>
            
            <div className="max-w-xl mx-auto mt-8">
                <h3 className="text-xl font-bold text-white mb-4">التسديدات السابقة</h3>
                {payments.length === 0 ? (
                    <p className="text-center text-gray-400">لا توجد تسديدات سابقة.</p>
                ) : (
                    <div className="space-y-3">
                        {payments.map(p => (
                            <div key={p.id} className="bg-gray-800 rounded-lg p-3 flex justify-between items-center">
                                <div>
                                    <p className="font-semibold text-gray-100">{p.customerName}</p>
                                    <p className="text-sm text-gray-400">{new Date(p.timestamp).toLocaleDateString()}</p>
                                </div>
                                <div className="flex items-center space-x-3 rtl:space-x-reverse">
                                    <p className="font-bold text-green-500">{p.amount.toLocaleString('ar-EG')} د.ع</p>
                                    <button onClick={() => startEditing(p)} className="text-blue-400 hover:text-blue-300 p-1">
                                        <PencilIcon className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};


const OrderConfirmationView: React.FC<{ order: Order; onBack: () => void }> = ({ order, onBack }) => {
    return (
        <div className="p-4 md:p-8 text-center">
            <div className="max-w-2xl mx-auto bg-gray-800 rounded-lg shadow-lg p-8">
                <CheckCircleIcon className="w-20 h-20 text-green-500 mx-auto mb-4" />
                <h2 className="text-3xl font-bold text-white mb-2">تم استلام طلبك بنجاح!</h2>
                <p className="text-gray-300 mb-6">شكراً لك. سيتم مراجعة طلبك وإعلامك بالتفاصيل قريباً.</p>
                
                <div className="bg-gray-700 rounded-lg p-4 text-right mb-6">
                    <h3 className="text-xl font-semibold text-white mb-4 border-b border-gray-600 pb-2">{`ملخص الطلب #${order.id.slice(0, 8)}`}</h3>
                    <div className="space-y-2">
                        {order.items.map(item => (
                            <div key={item.productId + item.unit} className="flex justify-between text-sm">
                                <span className="text-gray-200">{item.name} (×{item.quantity})</span>
                                <span className="font-mono text-gray-300">{item.totalPrice.toLocaleString('ar-EG')} د.ع</span>
                            </div>
                        ))}
                    </div>
                    <div className="border-t border-gray-600 mt-4 pt-4 flex justify-between items-center">
                        <span className="text-lg font-bold text-white">المجموع الكلي:</span>
                        <span className="text-xl font-bold text-green-400">{order.totalAmount.toLocaleString('ar-EG')} د.ع</span>
                    </div>
                </div>
                
                <button onClick={onBack} className="bg-amber-500 hover:bg-amber-600 text-white font-bold py-3 px-6 rounded-lg transition-colors">
                    العودة للتسوق
                </button>
            </div>
        </div>
    );
};

export const Dashboard: React.FC<DashboardProps> = ({
    user,
    products,
    orders,
    notifications,
    messages,
    repPayments,
    cart,
    shoppingForCustomer,
    lastPlacedOrder,
    unreadNotificationsCount,
    unreadMessagesCount,
    onLogout,
    onAddToCart,
    onUpdateCart,
    onRemoveFromCart,
    onPlaceOrder,
    onClearLastOrder,
    onStartShopping,
    onEndShopping,
    onSendMessage,
    onSubmitPayment,
    onUpdatePayment,
    onMarkNotificationsAsRead,
    onMarkMessagesAsRead,
    showSuccessMessage,
    showErrorMessage
}) => {
  const [view, setView] = useState<View>('products');
  const [isMarketModalOpen, setMarketModalOpen] = useState(false);
  const [isModifyPriceModalOpen, setModifyPriceModalOpen] = useState(false);
  const [productToModifyPrice, setProductToModifyPrice] = useState<Product | null>(null);
  const [customPrices, setCustomPrices] = useState<Record<string, number>>({});

  useEffect(() => {
    if (view === 'notifications') {
      onMarkNotificationsAsRead();
    }
    if (view === 'support') {
      onMarkMessagesAsRead();
    }
  }, [view, onMarkNotificationsAsRead, onMarkMessagesAsRead]);

  useEffect(() => {
    if (lastPlacedOrder) {
        setView('orderConfirmation');
    }
  }, [lastPlacedOrder]);

  const handleSetView = (newView: View) => {
    if (newView !== 'orderConfirmation') {
      onClearLastOrder();
    }
    setView(newView);
  };

  const handleStartShoppingWithModal = (details: any) => {
    onStartShopping(details);
    setMarketModalOpen(false);
  };
  
  const handleModifyPrice = (product: Product) => {
    setProductToModifyPrice(product);
    setModifyPriceModalOpen(true);
  };
  
  const handleSetPrice = (productId: string, price: number) => {
    const product = products.find(p => p.id === productId);
    if (product) {
      setCustomPrices(prev => ({ ...prev, [productId]: price }));
      showSuccessMessage(`تم تحديد سعر خاص لـ ${product.name}`);
    }
    setModifyPriceModalOpen(false);
    setProductToModifyPrice(null);
  };

  const renderView = () => {
    switch(view) {
      case 'cart':
        return <CartView cart={cart} user={user} shoppingForCustomer={shoppingForCustomer} onUpdateCart={onUpdateCart} onRemoveFromCart={onRemoveFromCart} onPlaceOrder={onPlaceOrder} onSetView={handleSetView} />;
      case 'orders':
        return <OrdersView orders={orders} onSetView={handleSetView} />;
      case 'notifications':
        return <NotificationsView notifications={notifications} onSetView={handleSetView} />;
      case 'support':
        return <SupportView user={user} messages={messages} onSendMessage={onSendMessage} onSetView={handleSetView} showSuccessMessage={showSuccessMessage} showErrorMessage={showErrorMessage} />;
      case 'payment':
        return <PaymentView payments={repPayments} onSubmit={onSubmitPayment} onUpdate={onUpdatePayment} onSetView={handleSetView} />;
      case 'orderConfirmation':
        return lastPlacedOrder ? <OrderConfirmationView order={lastPlacedOrder} onBack={() => handleSetView('products')} /> : <ProductListView products={products} user={user} shoppingForCustomer={shoppingForCustomer} customPrices={customPrices} onAddToCart={onAddToCart} onModifyPrice={handleModifyPrice} />;
      case 'products':
      default:
        return <ProductListView products={products} user={user} shoppingForCustomer={shoppingForCustomer} customPrices={customPrices} onAddToCart={onAddToCart} onModifyPrice={handleModifyPrice} />;
    }
  };

  return (
    <div className="bg-gray-900 min-h-screen">
        {isMarketModalOpen && <MarketInfoModal onSubmit={handleStartShoppingWithModal} onClose={() => setMarketModalOpen(false)} />}
        {isModifyPriceModalOpen && productToModifyPrice && <ModifyPriceModal product={productToModifyPrice} onSetPrice={handleSetPrice} onClose={() => setModifyPriceModalOpen(false)} />}

        <Header 
            user={user} 
            totalCartItems={cart.length} 
            unreadNotificationsCount={unreadNotificationsCount} 
            unreadMessagesCount={unreadMessagesCount}
            onSetView={handleSetView} 
            onSetMarketModalOpen={setMarketModalOpen} 
            onLogout={onLogout}
        />

        {user.type === UserType.REPRESENTATIVE && (
            <div className="bg-blue-900/50 text-center p-2 text-blue-200">
                {shoppingForCustomer ? (
                    <span>
                        التسوق لـ: <strong className="text-white">{shoppingForCustomer.storeName}</strong> 
                        <button onClick={onEndShopping} className="text-red-400 hover:text-red-300 font-bold mx-2">(إنهاء الجلسة)</button>
                    </span>
                ) : (
                    <span className="text-yellow-300">الرجاء تحديد ماركت الزبون لبدء التسوق.</span>
                )}
            </div>
        )}

        <main>
            {renderView()}
        </main>
    </div>
  );
};