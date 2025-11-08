import React, { useState, useEffect, useRef } from 'react';
import Login from './components/Login';
import { Dashboard } from './components/Dashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { User, UserType, Product, Order, Notification, Representative, Customer, CartItem, OrderStatus, Message, Payment, ProductSection, AppSettings } from './types';
import { mockProducts, mockOrders, mockRepresentatives, mockCustomers, mockNotifications, mockMessages, mockPayments } from './data';
import { CheckCircleIcon, XCircleIcon } from './components/Icons';

const Toast: React.FC<{ message: string; type: 'success' | 'error'; onClose: () => void; }> = ({ message, type, onClose }) => {
    const isError = type === 'error';
    const bgColor = isError ? 'bg-red-700' : 'bg-green-700'; // Darker backgrounds for toast
    const Icon = isError ? XCircleIcon : CheckCircleIcon;

    return (
        <div className={`fixed top-5 left-1/2 -translate-x-1/2 z-[100] ${bgColor} text-white font-bold p-4 rounded-lg shadow-xl flex items-center space-x-3 rtl:space-x-reverse animate-bounce-in`}>
            <Icon className="w-6 h-6" />
            <span>{message}</span>
            <button onClick={onClose} className="text-white/70 hover:text-white absolute -top-2 -right-2 rtl:-right-auto rtl:-left-2">
                 <XCircleIcon className="w-6 h-6 bg-black/20 rounded-full" />
            </button>
        </div>
    );
};


const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);

  // State Management initialized with local mock data
  const [products, setProducts] = useState<Product[]>(() => mockProducts.sort((a, b) => a.displayOrder - b.displayOrder));
  const [orders, setOrders] = useState<Order[]>(mockOrders);
  const [representatives, setRepresentatives] = useState<Representative[]>(mockRepresentatives);
  const [customers, setCustomers] = useState<Customer[]>(mockCustomers);
  const [notifications, setNotifications] = useState<Notification[]>(mockNotifications);
  const [messages, setMessages] = useState<Message[]>(mockMessages);
  const [payments, setPayments] = useState<Payment[]>(mockPayments);
  const [settings, setSettings] = useState<AppSettings>(() => {
    const savedSettings = localStorage.getItem('appSettings');
    return savedSettings ? JSON.parse(savedSettings) : { 
      maintenanceMode: { guestCustomers: false, permanentCustomers: false, representatives: false },
      disabledPages: { guestCustomers: false, permanentCustomers: false, representatives: false }
    };
  });
  
  const [cart, setCart] = useState<CartItem[]>([]);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error'; id: number } | null>(null);
  const successToastTimer = useRef<number | null>(null);

  const [shoppingForCustomer, setShoppingForCustomer] = useState<Customer | null>(null);
  const [lastPlacedOrder, setLastPlacedOrder] = useState<Order | null>(null);
  
  const [lastReadTimestamps, setLastReadTimestamps] = useState<{ notifications: number, messages: number } | null>(null);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [newOrdersCount, setNewOrdersCount] = useState(0);

  const closeToast = () => {
    if (successToastTimer.current) {
        clearTimeout(successToastTimer.current);
    }
    setToast(null);
  };

  const showSuccessMessage = (message: string) => {
    if (successToastTimer.current) {
        clearTimeout(successToastTimer.current);
    }
    const newToast = { message, type: 'success' as const, id: Date.now() };
    setToast(newToast);
    successToastTimer.current = window.setTimeout(() => {
        setToast(currentToast => (currentToast?.id === newToast.id ? null : currentToast));
    }, 2000); // 2 seconds
  };

  const showErrorMessage = (message: string, error?: any) => {
    if (successToastTimer.current) {
        clearTimeout(successToastTimer.current);
    }
    console.error("Application Error:", message, error);
    setToast({ message, type: 'error', id: Date.now() });
  };

  useEffect(() => {
    const interval = setInterval(() => {
        setNotifications(currentNotifications =>
            currentNotifications.filter(n => !n.expiresAt || n.expiresAt > Date.now())
        );
    }, 60000); // Check every minute
    return () => clearInterval(interval);
  }, []);
  
  useEffect(() => {
      const sessionUser = localStorage.getItem('currentUser');
      if (sessionUser) {
          const parsedUser = JSON.parse(sessionUser);
          // Re-validate user against current active status
          if (parsedUser.type === UserType.CUSTOMER) {
            const customer = customers.find(c => c.id === parsedUser.id);
            if (customer && customer.isActive) {
                setCurrentUser({ ...parsedUser, details: customer });
            } else {
                handleLogout(); // Log out if customer is inactive
            }
          } else if (parsedUser.type === UserType.REPRESENTATIVE) {
            const rep = representatives.find(r => r.id === parsedUser.id);
            if (rep && rep.isActive) {
                setCurrentUser({ ...parsedUser, details: rep });
            } else {
                handleLogout(); // Log out if rep is inactive
            }
          } else { // Admin
            setCurrentUser(parsedUser);
          }
          
          const storedTimestamps = localStorage.getItem(`lastReadTimestamps_${parsedUser.id}`);
          setLastReadTimestamps(storedTimestamps ? JSON.parse(storedTimestamps) : { notifications: 0, messages: 0 });
      }
      const savedCart = localStorage.getItem('cart');
      if (savedCart) setCart(JSON.parse(savedCart));
  }, [customers, representatives]); // Re-run if customers/representatives change, to update isActive status

  useEffect(() => {
    if (!currentUser || !lastReadTimestamps) return;

    const relevantNotifications = notifications.filter(n => n.targetAudience === 'all' || n.targetAudience === `${currentUser.type}s`);
    const unreadNotifs = relevantNotifications.filter(n => new Date(n.timestamp).getTime() > lastReadTimestamps.notifications).length;
    setUnreadNotificationsCount(unreadNotifs);

    const relevantMessages = messages.filter(m => m.userId === currentUser.id && m.sender === 'admin');
    const unreadMsgs = relevantMessages.filter(m => new Date(m.timestamp).getTime() > lastReadTimestamps.messages).length;
    setUnreadMessagesCount(unreadMsgs);
    
    // Calculate new orders for admin dashboard
    const newPendingOrders = orders.filter(o => o.status === OrderStatus.PENDING && new Date(o.timestamp).getTime() > (localStorage.getItem('adminLastOrderCheck') ? Number(localStorage.getItem('adminLastOrderCheck')) : 0)).length;
    setNewOrdersCount(newPendingOrders);

  }, [currentUser, notifications, messages, lastReadTimestamps, orders]);

  const markAsRead = (type: 'notifications' | 'messages') => {
      if (!currentUser) return;
      const newTimestamps = { 
          notifications: lastReadTimestamps?.notifications ?? 0,
          messages: lastReadTimestamps?.messages ?? 0,
          [type]: Date.now() 
      };
      setLastReadTimestamps(newTimestamps);
      localStorage.setItem(`lastReadTimestamps_${currentUser.id}`, JSON.stringify(newTimestamps));
      if (type === 'notifications') setUnreadNotificationsCount(0);
      if (type === 'messages') setUnreadMessagesCount(0);
  };
  
  // For Admin dashboard only
  const markOrdersChecked = () => {
    localStorage.setItem('adminLastOrderCheck', Date.now().toString());
    setNewOrdersCount(0);
  }

  const handleLogin = async (type: UserType, details: Record<string, string>, mode?: 'guest' | 'login' | 'register') => {
    setLoginError(null);
    let user: User | null = null;
    
    if (type === UserType.ADMIN) {
        if (details.code === '2004010421') {
            user = { id: 'admin', name: 'Admin', type: UserType.ADMIN };
        } else {
            setLoginError("رمز المشرف غير صحيح");
            return;
        }
    } else if (type === UserType.REPRESENTATIVE) {
        if (settings.maintenanceMode.representatives) {
            setLoginError("تسجيل الدخول للمناديب معطل حالياً.");
            return;
        }
        const foundRep = representatives.find(r => r.name.toLowerCase() === details.name.toLowerCase() && r.password === details.password);
        if (foundRep) {
            if (!foundRep.isActive) {
                setLoginError("هذا الحساب معطل. يرجى التواصل مع الإدارة.");
                return;
            }
            user = { id: foundRep.id, name: foundRep.name, type: UserType.REPRESENTATIVE, details: foundRep };
        } else {
            setLoginError("اسم المندوب أو الرمز السري غير صحيح");
            return;
        }
    } else if (type === UserType.CUSTOMER) {
        switch (mode) {
            case 'guest':
                if (settings.maintenanceMode.guestCustomers) {
                    setLoginError("تسجيل الدخول للزبائن السريعين معطل حالياً.");
                    return;
                }
                const guestCustomer: Customer = {
                    id: `guest_${crypto.randomUUID()}`,
                    storeName: details.storeName,
                    address: details.address,
                    phoneNumber: details.phoneNumber,
                    createdAt: new Date(),
                    lastLoginAt: new Date(),
                    accountType: 'guest',
                    isActive: true, // Guest accounts are active by default
                };
                setCustomers(prev => [...prev, guestCustomer]);
                user = { id: guestCustomer.id, name: guestCustomer.storeName, type: UserType.CUSTOMER, details: guestCustomer };
                break;
            case 'login':
            case 'register':
                 if (settings.maintenanceMode.permanentCustomers) {
                    setLoginError("تسجيل الدخول للزبائن الثابتين معطل حالياً.");
                    return;
                }
                if (mode === 'login') {
                    const foundCustomer = customers.find(c =>
                        c.accountType === 'permanent' &&
                        c.password === details.password &&
                        (c.phoneNumber === details.identifier || c.storeName.toLowerCase().includes(details.identifier.toLowerCase()))
                    );
                    if (foundCustomer) {
                        if (!foundCustomer.isActive) {
                            setLoginError("هذا الحساب معطل. يرجى التواصل مع الإدارة.");
                            return;
                        }
                        const updatedCustomerDetails = { ...foundCustomer, lastLoginAt: new Date() };
                        user = { id: foundCustomer.id, name: foundCustomer.storeName, type: UserType.CUSTOMER, details: updatedCustomerDetails };
                        setCustomers(prevCustomers => prevCustomers.map(c => c.id === foundCustomer.id ? { ...c, lastLoginAt: new Date() } : c));
                    } else {
                        setLoginError("بيان التعريف أو الرمز السري غير صحيح");
                        return;
                    }
                } else { // register
                     if (customers.some(c => c.phoneNumber === details.phoneNumber && c.accountType === 'permanent')) {
                        setLoginError("رقم الهاتف مسجل بالفعل. الرجاء تسجيل الدخول.");
                        return;
                    }
                    const newCustomer: Customer = {
                        id: crypto.randomUUID(),
                        storeName: details.storeName,
                        address: details.address,
                        phoneNumber: details.phoneNumber,
                        createdAt: new Date(),
                        lastLoginAt: new Date(),
                        accountType: 'permanent',
                        password: details.password,
                        isActive: true, // New permanent accounts are active by default
                    };
                    setCustomers(prev => [...prev, newCustomer]);
                    user = { id: newCustomer.id, name: newCustomer.storeName, type: UserType.CUSTOMER, details: newCustomer };
                }
                break;
        }
    }

    setCurrentUser(user);
    if (user && user.type !== UserType.ADMIN) { // Don't save admin in localStorage to force login on refresh
        localStorage.setItem('currentUser', JSON.stringify(user));
    }
    if (user?.type === UserType.ADMIN) {
        markOrdersChecked(); // Reset new orders count for admin when they log in
    }
  };
  
  const handleLogout = () => {
    setCurrentUser(null);
    setCart([]);
    setShoppingForCustomer(null);
    setLastPlacedOrder(null);
    localStorage.removeItem('currentUser');
    localStorage.removeItem('cart');
    setLastReadTimestamps(null); // Clear timestamps on logout
  };
  
  const handleEndShopping = () => {
    setShoppingForCustomer(null);
  };
  
  const handleForgotPasswordRequest = (storeName: string, phoneNumber: string): Customer | null => {
    const customer = customers.find(c => c.phoneNumber === phoneNumber && c.accountType === 'permanent' && c.storeName.toLowerCase().includes(storeName.toLowerCase()));
    return customer || null;
  }

  const handleResetPassword = (customerId: string, newPassword: string) => {
      setCustomers(prev => prev.map(c => 
          c.id === customerId ? { ...c, password: newPassword } : c
      ));
      showSuccessMessage("تم تحديث كلمة المرور بنجاح.");
  }

  const handleAddToCart = (item: CartItem) => {
    setCart(prevCart => {
        const existingItem = prevCart.find(i => i.productId === item.productId && i.unit === item.unit);
        let newCart;
        if (existingItem) {
            newCart = prevCart.map(i =>
                i.productId === item.productId && i.unit === item.unit
                ? { ...i, quantity: i.quantity + item.quantity, totalPrice: i.singlePrice * (i.quantity + item.quantity) }
                : i
            );
        } else {
            newCart = [...prevCart, item];
        }
        localStorage.setItem('cart', JSON.stringify(newCart));
        return newCart;
    });
    showSuccessMessage(`تمت إضافة ${item.name} إلى السلة`);
  };

  const handleUpdateCart = (productId: string, unit: CartItem['unit'], quantity: number) => {
    setCart(prevCart => {
        const newCart = prevCart.map(item =>
            item.productId === productId && item.unit === unit
            ? { ...item, quantity: Math.max(0, quantity), totalPrice: item.singlePrice * Math.max(0, quantity) }
            : item
        ).filter(item => item.quantity > 0);
        localStorage.setItem('cart', JSON.stringify(newCart));
        return newCart;
    });
  };
  
  const handleRemoveFromCart = (productId: string, unit: CartItem['unit']) => {
    setCart(prevCart => {
        const newCart = prevCart.filter(item => !(item.productId === productId && item.unit === unit));
        localStorage.setItem('cart', JSON.stringify(newCart));
        return newCart;
    });
  };

  const handlePlaceOrder = async (notes: string): Promise<boolean> => {
    if (!currentUser || cart.length === 0) return false;
    let customerId = currentUser.id;
    let customerName = currentUser.name;

    if(currentUser.type === UserType.REPRESENTATIVE) {
        if (!shoppingForCustomer) {
            showErrorMessage("الرجاء تحديد زبون أولاً");
            return false;
        }
        customerId = shoppingForCustomer.id;
        customerName = shoppingForCustomer.storeName;
    }
    
    const newOrder: Order = {
        id: crypto.randomUUID(),
        user: { id: customerId, name: customerName },
        items: cart,
        totalAmount: cart.reduce((sum, item) => sum + item.totalPrice, 0),
        status: OrderStatus.PENDING,
        notes: notes,
        timestamp: new Date(),
        placedBy: currentUser.type === UserType.REPRESENTATIVE ? { id: currentUser.id, name: currentUser.name } : undefined,
    };
    
    setOrders(prev => [newOrder, ...prev].sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
    setNewOrdersCount(c => c + 1); // Increment for admin
    setLastPlacedOrder(newOrder);
    setCart([]);
    localStorage.removeItem('cart');
    handleEndShopping();
    showSuccessMessage("تم إرسال طلبك بنجاح!");
    return true;
  };
  
  const fileToDataUrl = (file: File): Promise<string> => {
      return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
      });
  };

  const handleAddProduct = async (product: Omit<Product, 'id'|'originalCartonPrice'|'displayOrder'>, imageFile: File | null) => {
    try {
        const imageUrl = imageFile ? await fileToDataUrl(imageFile) : 'https://picsum.photos/seed/placeholder/300/200';
        const maxOrder = products.reduce((max, p) => Math.max(p.displayOrder, max), -1); // Start from -1 for empty array
        const newProduct: Product = {
            ...product,
            id: crypto.randomUUID(),
            displayOrder: maxOrder + 1,
            imageUrl,
        };
        setProducts(prev => [...prev, newProduct]);
        showSuccessMessage("تمت إضافة المنتج بنجاح");
    } catch (error) {
        showErrorMessage("فشل إضافة المنتج", error);
    }
  };

  const handleStartShopping = (details: { storeName: string; address: string; phoneNumber: string; }) => {
    let foundCustomer = customers.find(c => c.phoneNumber === details.phoneNumber);
    if(foundCustomer) {
        if (!foundCustomer.isActive) {
            showErrorMessage(`حساب ${foundCustomer.storeName} معطل`);
            return;
        }
        setShoppingForCustomer(foundCustomer);
        showSuccessMessage(`بدء التسوق لـ: ${foundCustomer.storeName}`);
    } else {
        const newCustomer: Customer = {
            id: crypto.randomUUID(),
            storeName: details.storeName,
            address: details.address,
            phoneNumber: details.phoneNumber,
            createdAt: new Date(),
            accountType: 'guest',
            isActive: true,
        };
        setCustomers(prev => [...prev, newCustomer]);
        setShoppingForCustomer(newCustomer);
        showSuccessMessage(`بدء التسوق لـ: ${newCustomer.storeName}`);
    }
  };

  const handleUpdateProduct = async (product: Product, imageFile: File | null) => {
    try {
        let imageUrl = product.imageUrl;
        if (imageFile) {
            imageUrl = await fileToDataUrl(imageFile);
        }
        setProducts(prev => prev.map(p => p.id === product.id ? { ...product, imageUrl } : p));
        showSuccessMessage("تم تحديث المنتج بنجاح");
    } catch (error) {
        showErrorMessage("فشل تحديث المنتج", error);
    }
  };

  const handleDeleteProduct = (productId: string) => {
    setProducts(prev => prev.filter(p => p.id !== productId));
    showSuccessMessage("تم حذف المنتج");
  };
  
  const handleToggleProductStatus = (id: string, currentStatus: boolean) => {
    setProducts(prev => prev.map(p => p.id === id ? { ...p, isActive: !currentStatus } : p));
  };
  
  const handleReorderProduct = (draggedProductId: string, targetProductId: string | null, targetSection: ProductSection) => {
    setProducts(currentProducts => {
        let productsCopy = [...currentProducts];
        const draggedItemIndex = productsCopy.findIndex(p => p.id === draggedProductId);
        if (draggedItemIndex === -1) return currentProducts;

        // 1. Remove dragged item and update its section
        const [draggedItem] = productsCopy.splice(draggedItemIndex, 1);
        draggedItem.section = targetSection;

        // 2. Find insert position
        let insertIndex = -1;
        if (targetProductId) {
            insertIndex = productsCopy.findIndex(p => p.id === targetProductId);
        } else {
            // Dropped on a section header. Find first item of that section.
            insertIndex = productsCopy.findIndex(p => p.section === targetSection);
            if (insertIndex === -1) {
                // Section is empty, find position based on section order
                const sectionOrder = Object.values(ProductSection);
                const targetSectionOrderIndex = sectionOrder.indexOf(targetSection);
                
                let lastProductIndexOfPreviousSections = -1;
                for(let i = productsCopy.length - 1; i >= 0; i--) {
                    const productSectionOrderIndex = sectionOrder.indexOf(productsCopy[i].section);
                    if(productSectionOrderIndex < targetSectionOrderIndex) {
                        lastProductIndexOfPreviousSections = i;
                        break;
                    }
                }
                insertIndex = lastProductIndexOfPreviousSections + 1;
            }
        }
        
        // 3. Insert the item
        productsCopy.splice(insertIndex, 0, draggedItem);

        // 4. Re-assign displayOrder
        const reorderedProducts = productsCopy.map((p, index) => ({ ...p, displayOrder: index }));

        return reorderedProducts;
    });
    showSuccessMessage("تم الترتيب بنجاح");
};

  const handleUpdateOrderStatus = (orderId: string, status: OrderStatus) => {
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status } : o));
    showSuccessMessage("تم تحديث حالة الطلب");
  };
  
  const handleUpdateOrderItems = (orderId: string, items: CartItem[], totalAmount: number) => {
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, items, totalAmount } : o));
    showSuccessMessage("تم تحديث الفاتورة");
  };

  const handleDeleteOrder = (orderId: string) => {
    setOrders(prev => prev.filter(o => o.id !== orderId));
    showSuccessMessage("تم حذف الطلب");
  };

  const handleUpdateCustomer = (customer: Customer) => {
    setCustomers(prev => prev.map(c => c.id === customer.id ? customer : c));
    showSuccessMessage("تم تحديث بيانات الزبون");
  };
  
  const handleDeleteCustomer = (customerId: string) => {
    setCustomers(prev => prev.filter(c => c.id !== customerId));
    setOrders(prev => prev.filter(o => o.user.id !== customerId));
    setMessages(prev => prev.filter(m => m.userId !== customerId)); // Delete customer's messages
    showSuccessMessage("تم حذف الزبون وطلباته");
  };
  
  const handleAddRepresentative = (rep: Omit<Representative, 'id' | 'createdAt'>) => {
    const newRep: Representative = {
      ...rep,
      id: crypto.randomUUID(),
      createdAt: new Date(),
    };
    setRepresentatives(prev => [...prev, newRep]);
    showSuccessMessage(`تمت إضافة المندوب '${newRep.name}' بنجاح`);
  };

  const handleUpdateRepresentative = (rep: Representative) => {
    setRepresentatives(prev => prev.map(r => r.id === rep.id ? rep : r));
    showSuccessMessage("تم تحديث بيانات المندوب");
  };

  const handleDeleteRepresentative = (repId: string) => {
    setRepresentatives(prev => prev.filter(r => r.id !== repId));
    setOrders(prev => prev.filter(o => o.placedBy?.id !== repId)); // Delete orders placed by this rep
    setMessages(prev => prev.filter(m => m.userId !== repId)); // Delete rep's messages
    setPayments(prev => prev.filter(p => p.representativeId !== repId)); // Delete rep's payments
    showSuccessMessage("تم حذف المندوب");
  };
  
  const handleUpdatePayment = (payment: Payment) => {
    setPayments(prev => prev.map(p => p.id === payment.id ? payment : p));
    showSuccessMessage("تم تحديث التسديد");
  };

  const handleDeletePayment = (paymentId: string) => {
    setPayments(prev => prev.filter(p => p.id !== paymentId));
    showSuccessMessage("تم حذف التسديد");
  };
  
  const handleAdminSendMessage = (text?: string, imageUrl?: string, userId?: string, userName?: string) => {
      if (!userId || !userName) return;
      const newMessage: Message = {
          id: crypto.randomUUID(),
          userId,
          userName,
          sender: 'admin',
          text,
          imageUrl,
          timestamp: new Date(),
      };
      setMessages(prev => [...prev, newMessage]);
      showSuccessMessage("تم إرسال الرسالة بنجاح");
  };
  
  const handleUserSendMessage = (text?: string, imageUrl?: string) => {
      if (!currentUser) return;
      const newMessage: Message = {
          id: crypto.randomUUID(),
          userId: currentUser.id,
          userName: currentUser.name,
          sender: 'user',
          text,
          imageUrl,
          timestamp: new Date(),
      };
      setMessages(prev => [...prev, newMessage]);
  };
  
  const handleDeleteConversation = (userId: string) => {
    setMessages(prev => prev.filter(m => m.userId !== userId));
    showSuccessMessage("تم حذف المحادثة");
  };

  const handleSendNotification = (notification: Omit<Notification, 'id' | 'timestamp' | 'expiresAt'>) => {
    let expiresAt: number | undefined = undefined;
    const now = Date.now();
    switch (notification.duration) {
        case '1h': expiresAt = now + 3600000; break;
        case '12h': expiresAt = now + 43200000; break;
        case '24h': expiresAt = now + 86400000; break;
    }
    const newNotification: Notification = {
      ...notification,
      id: crypto.randomUUID(),
      timestamp: new Date(),
      expiresAt,
    };
    setNotifications(prev => [newNotification, ...prev]);
    showSuccessMessage("تم إرسال الإشعار بنجاح");
  };

  const handleDeleteNotification = (notificationId: string) => {
    setNotifications(prev => prev.filter(n => n.id !== notificationId));
    showSuccessMessage("تم حذف الإشعار.");
  };

  const handleUpdateSettings = (newSettings: AppSettings) => {
      setSettings(newSettings);
      localStorage.setItem('appSettings', JSON.stringify(newSettings));
      showSuccessMessage("تم حفظ الإعدادات");
  };
  
  const handleSubmitPayment = (payment: { amount: number; notes: string; storeName: string; }) => {
    if (currentUser?.type !== UserType.REPRESENTATIVE) return;
    const newPayment: Payment = {
        id: crypto.randomUUID(),
        representativeId: currentUser.id,
        representativeName: currentUser.name,
        customerName: payment.storeName,
        amount: payment.amount,
        notes: payment.notes,
        timestamp: new Date(),
        isRecorded: false,
    };
    setPayments(prev => [newPayment, ...prev]);
    showSuccessMessage("تم تسجيل الدفعة بنجاح");
  };

  const handleImportProducts = async (importedProducts: Product[]): Promise<boolean> => {
      try {
          setProducts(prevProducts => {
              const productMap = new Map(prevProducts.map(p => [p.id, p]));
              importedProducts.forEach((p: Product) => { // Assert p as Product
                // Ensure displayOrder is set, if not, append to end
                if (p.displayOrder === undefined || p.displayOrder === null) {
                    p.displayOrder = prevProducts.length + productMap.size; // Simple incremental order
                }
                productMap.set(p.id, p);
              });
              // Sort by section, then by displayOrder, then reassign displayOrder to ensure continuity
              const sortedAndOrdered = Array.from(productMap.values()).sort((a: Product, b: Product) => { // Assert a, b as Product
                  const sectionOrder = Object.values(ProductSection).indexOf(a.section) - Object.values(ProductSection).indexOf(b.section);
                  if (sectionOrder !== 0) return sectionOrder;
                  return a.displayOrder - b.displayOrder;
              }).map((p: Product, index) => ({ ...p, displayOrder: index })); // Assert p as Product

              return sortedAndOrdered;
          });
          return true;
      } catch (e) {
          showErrorMessage("حدث خطأ أثناء تحديث قائمة المنتجات.", e);
          return false;
      }
  };

  if (!currentUser) {
    return (
      <>
        {toast && <Toast message={toast.message} type={toast.type} onClose={closeToast} />}
        <Login
          onLogin={handleLogin}
          error={loginError}
          settings={settings}
          onForgotPasswordRequest={handleForgotPasswordRequest}
          onResetPassword={handleResetPassword}
          showSuccessMessage={showSuccessMessage}
        />
      </>
    );
  }

  if (currentUser.type === UserType.ADMIN) {
    return (
      <>
        {toast && <Toast message={toast.message} type={toast.type} onClose={closeToast} />}
        <AdminDashboard
          products={products}
          orders={orders}
          representatives={representatives}
          customers={customers}
          payments={payments}
          messages={messages}
          notifications={notifications}
          settings={settings}
          newOrdersCount={newOrdersCount}
          onLogout={handleLogout}
          onAddProduct={handleAddProduct}
          onUpdateProduct={handleUpdateProduct}
          onDeleteProduct={handleDeleteProduct}
          onToggleProductStatus={handleToggleProductStatus}
          onReorderProduct={handleReorderProduct}
          onUpdateOrderStatus={handleUpdateOrderStatus}
          onUpdateOrderItems={handleUpdateOrderItems}
          onDeleteOrder={handleDeleteOrder}
          onShowErrorMessage={showErrorMessage}
          onUpdateCustomer={handleUpdateCustomer}
          onDeleteCustomer={handleDeleteCustomer}
          onAddRepresentative={handleAddRepresentative}
          onUpdateRepresentative={handleUpdateRepresentative}
          onDeleteRepresentative={handleDeleteRepresentative}
          onUpdatePayment={handleUpdatePayment}
          onDeletePayment={handleDeletePayment}
          onSendMessage={handleAdminSendMessage}
          onDeleteConversation={handleDeleteConversation}
          onSendNotification={handleSendNotification}
          onDeleteNotification={handleDeleteNotification}
          onImportProducts={handleImportProducts}
          onShowSuccessMessage={showSuccessMessage}
          onUpdateSettings={handleUpdateSettings}
        />
      </>
    );
  }

  const userOrders = orders.filter(o => o.user.id === currentUser.id || o.placedBy?.id === currentUser.id);
  const userMessages = messages.filter(m => m.userId === currentUser.id);
  const userRepPayments = payments.filter(p => p.representativeId === currentUser.id);
  
  const dashboardProps = {
        user: currentUser,
        products: products.filter(p => p.isActive),
        orders: userOrders,
        notifications: notifications.filter(n => {
            if (n.targetAudience === 'all') return true;
            if (currentUser.type === UserType.CUSTOMER) {
                const customerDetails = currentUser.details as Customer;
                if (n.targetAudience === 'customers') return true;
                if (n.targetAudience === 'permanent_customers' && customerDetails.accountType === 'permanent') return true;
                if (n.targetAudience === 'guest_customers' && customerDetails.accountType === 'guest') return true;
            }
            if (currentUser.type === UserType.REPRESENTATIVE && n.targetAudience === 'representatives') return true;
            return false;
        }),
        messages: userMessages,
        repPayments: userRepPayments,
        cart,
        shoppingForCustomer,
        lastPlacedOrder,
        unreadNotificationsCount,
        unreadMessagesCount,
        onLogout: handleLogout,
        onAddToCart: handleAddToCart,
        onUpdateCart: handleUpdateCart,
        onRemoveFromCart: handleRemoveFromCart,
        onPlaceOrder: handlePlaceOrder,
        onClearLastOrder: () => setLastPlacedOrder(null),
        onStartShopping: handleStartShopping,
        onEndShopping: handleEndShopping,
        onSendMessage: handleUserSendMessage,
        onSubmitPayment: handleSubmitPayment,
        onUpdatePayment: handleUpdatePayment,
        onMarkNotificationsAsRead: () => markAsRead('notifications'),
        onMarkMessagesAsRead: () => markAsRead('messages'),
        showSuccessMessage,
        showErrorMessage,
  };

  return (
    <>
      {toast && <Toast message={toast.message} type={toast.type} onClose={closeToast} />}
      <Dashboard {...dashboardProps} />
    </>
  );
};

export default App;