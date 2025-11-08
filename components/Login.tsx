import React, { useState, useRef, useEffect, useMemo } from 'react';
import { UserType, Customer, AppSettings } from '../types';

interface LoginProps {
  onLogin: (type: UserType, details: Record<string, string>, mode?: 'guest' | 'login' | 'register') => void;
  error: string | null;
  settings: AppSettings;
  onForgotPasswordRequest: (storeName: string, phoneNumber: string) => Customer | null;
  onResetPassword: (customerId: string, newPassword: string) => void;
  showSuccessMessage: (message: string) => void;
}

const TabButton: React.FC<{ type: UserType; label: string; activeType: UserType; onClick: (type: UserType) => void; }> = ({ type, label, activeType, onClick }) => {
    return (
        <button
        type="button"
        onClick={() => onClick(type)}
        className={`flex-1 py-3 text-lg font-bold transition-colors duration-300 ${
            activeType === type
            ? 'bg-amber-500 text-white'
            : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
        }`}
        >
        {label}
        </button>
    )
};

const CustomerModeButton: React.FC<{ label: string; mode: 'guest' | 'login' | 'register'; activeMode: string; onClick: () => void; isVisible?: boolean }> = ({ label, mode, activeMode, onClick, isVisible = true }) => {
    if (!isVisible) return null;
    return (
        <button
            type="button"
            onClick={onClick}
            className={`flex-1 py-2 text-sm rounded-md transition-colors ${activeMode === mode ? 'bg-amber-600 text-white shadow' : 'bg-gray-600 text-gray-200 hover:bg-gray-500'}`}
        >
            {label}
        </button>
    )
};

const ForgotPasswordModal: React.FC<{
    onClose: () => void;
    onForgotPasswordRequest: (storeName: string, phoneNumber: string) => Customer | null;
    onResetPassword: (customerId: string, newPassword: string) => void;
    showSuccessMessage: (message: string) => void;
}> = ({ onClose, onForgotPasswordRequest, onResetPassword, showSuccessMessage }) => {
    const [step, setStep] = useState(1); // 1: request, 2: reset
    const [requestDetails, setRequestDetails] = useState({ storeName: '', phoneNumber: '' });
    const [newPassword, setNewPassword] = useState('');
    const [matchedCustomer, setMatchedCustomer] = useState<Customer | null>(null);
    const [error, setError] = useState('');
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

    const handleRequest = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        const customer = onForgotPasswordRequest(requestDetails.storeName, requestDetails.phoneNumber);
        if (customer) {
            setMatchedCustomer(customer);
            setStep(2);
        } else {
            setError("المعلومات غير مطابقة. يرجى المحاولة مرة أخرى.");
        }
    };
    
    const handleReset = (e: React.FormEvent) => {
        e.preventDefault();
        if (matchedCustomer && newPassword) {
            onResetPassword(matchedCustomer.id, newPassword);
            showSuccessMessage("تم تحديث كلمة المرور بنجاح.");
            onClose();
        }
    };

    return (
         <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
            <div ref={modalRef} className="w-full max-w-md bg-gray-800 rounded-2xl shadow-xl overflow-hidden animate-bounce-in">
                <div className="p-8">
                    {step === 1 ? (
                        <form onSubmit={handleRequest} className="space-y-4">
                            <h2 className="text-2xl font-bold text-white text-center mb-4">استعادة كلمة المرور</h2>
                            <p className="text-sm text-gray-300 text-center mb-4">أدخل اسم الماركت ورقم الهاتف المسجل للتحقق.</p>
                            <div>
                                <label className="block mb-2 text-sm font-medium text-gray-300">اسم الماركت</label>
                                <input type="text" value={requestDetails.storeName} onChange={e => setRequestDetails({...requestDetails, storeName: e.target.value})} className="w-full p-3 bg-gray-700 rounded-lg text-white" required autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false" />
                            </div>
                             <div>
                                <label className="block mb-2 text-sm font-medium text-gray-300">رقم الهاتف</label>
                                <input type="tel" value={requestDetails.phoneNumber} onChange={e => setRequestDetails({...requestDetails, phoneNumber: e.target.value})} className="w-full p-3 bg-gray-700 rounded-lg text-white" required autoComplete="off" />
                            </div>
                            {error && <p className="text-red-400 text-center">{error}</p>}
                            <div className="flex space-x-2 rtl:space-x-reverse pt-2">
                                <button type="button" onClick={onClose} className="w-full bg-gray-700 text-white font-bold py-3 rounded-lg hover:bg-gray-600">إلغاء</button>
                                <button type="submit" className="w-full bg-blue-600 text-white font-bold py-3 rounded-lg hover:bg-blue-700">تحقق</button>
                            </div>
                        </form>
                    ) : (
                         <form onSubmit={handleReset} className="space-y-4">
                             <h2 className="text-2xl font-bold text-white text-center mb-4">تعيين كلمة مرور جديدة</h2>
                             <p className="text-sm text-gray-300 text-center mb-4">تم التحقق بنجاح. أدخل كلمة المرور الجديدة.</p>
                             <div>
                                <label className="block mb-2 text-sm font-medium text-gray-300">كلمة المرور الجديدة</label>
                                <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} className="w-full p-3 bg-gray-700 rounded-lg text-white" required autoComplete="new-password" />
                            </div>
                            <div className="flex space-x-2 rtl:space-x-reverse pt-2">
                                <button type="button" onClick={onClose} className="w-full bg-gray-700 text-white font-bold py-3 rounded-lg hover:bg-gray-600">إلغاء</button>
                                <button type="submit" className="w-full bg-green-600 text-white font-bold py-3 rounded-lg hover:bg-green-700">حفظ</button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};


const Login: React.FC<LoginProps> = ({ onLogin, error, settings, onForgotPasswordRequest, onResetPassword, showSuccessMessage }) => {
  const [loginType, setLoginType] = useState<UserType>(UserType.CUSTOMER);
  const [customerMode, setCustomerMode] = useState<'guest' | 'login' | 'register'>('guest');
  
  const [guestDetails, setGuestDetails] = useState({ storeName: '', address: '', phoneNumber: '' });
  const [loginDetails, setLoginDetails] = useState({ identifier: '', password: '' });
  const [registerDetails, setRegisterDetails] = useState({ storeName: '', address: '', phoneNumber: '', password: '' });
  
  const [repDetails, setRepDetails] = useState({ name: '', password: '' });
  const [adminCode, setAdminCode] = useState('');

  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(false);

  useEffect(() => {
    if (settings.maintenanceMode.guestCustomers) {
        setCustomerMode('login'); // Default to login if guest is in maintenance
    }
  }, [settings.maintenanceMode.guestCustomers]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    switch (loginType) {
      case UserType.CUSTOMER:
        if (customerMode === 'guest') onLogin(UserType.CUSTOMER, guestDetails, 'guest');
        else if (customerMode === 'login') onLogin(UserType.CUSTOMER, loginDetails, 'login');
        else onLogin(UserType.CUSTOMER, registerDetails, 'register');
        break;
      case UserType.REPRESENTATIVE:
        onLogin(UserType.REPRESENTATIVE, repDetails);
        break;
      case UserType.ADMIN:
        onLogin(UserType.ADMIN, { code: adminCode });
        break;
    }
  };

  const renderMaintenanceMessage = () => (
    <div className="text-center p-4 bg-yellow-900/50 rounded-lg">
        <h3 className="font-bold text-yellow-300 text-xl">تحت الصيانة</h3>
        <p className="text-yellow-400 mt-2">هذا القسم قيد التحديث حالياً. يرجى المحاولة لاحقاً.</p>
    </div>
  );
  
  const showGuestCustomer = !settings.disabledPages.guestCustomers;
  const showPermanentCustomer = !settings.disabledPages.permanentCustomers;
  const showRepresentative = !settings.disabledPages.representatives;

  const renderCustomerForm = () => {
    switch (customerMode) {
      case 'guest':
        if (settings.maintenanceMode.guestCustomers) return renderMaintenanceMessage();
        return (
          <>
            <div className="p-3 mb-4 bg-yellow-900/50 rounded-lg text-center">
                <p className="text-yellow-300 text-sm">تسجيل سريع ومؤقت للتسوق الفوري.</p>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block mb-2 text-sm font-medium text-gray-300">اسم الماركت</label>
                <input type="text" className="w-full p-3 bg-gray-700 rounded-lg text-white" value={guestDetails.storeName} onChange={(e) => setGuestDetails({ ...guestDetails, storeName: e.target.value })} required autoComplete="off" autoCorrect="off" spellCheck="false" autoCapitalize="off" />
              </div>
              <div>
                <label className="block mb-2 text-sm font-medium text-gray-300">العنوان</label>
                <textarea rows={2} className="w-full p-3 bg-gray-700 rounded-lg text-white resize-none" value={guestDetails.address} onChange={(e) => setGuestDetails({ ...guestDetails, address: e.target.value })} required autoComplete="off" autoCorrect="off" spellCheck="false" autoCapitalize="off" />
              </div>
              <div>
                <label className="block mb-2 text-sm font-medium text-gray-300">رقم الهاتف</label>
                <input type="tel" className="w-full p-3 bg-gray-700 rounded-lg text-white" value={guestDetails.phoneNumber} onChange={(e) => setGuestDetails({ ...guestDetails, phoneNumber: e.target.value })} required autoComplete="off" />
              </div>
            </div>
          </>
        );
      case 'login':
         if (settings.maintenanceMode.permanentCustomers) return renderMaintenanceMessage();
        return (
          <div className="space-y-4">
            <div>
              <label className="block mb-2 text-sm font-medium text-gray-300">بيان التعريف</label>
              <input 
                type="text" 
                placeholder="اسم الماركت أو رقم الهاتف"
                className="w-full p-3 bg-gray-700 rounded-lg text-white placeholder-gray-400" 
                value={loginDetails.identifier} 
                onChange={(e) => setLoginDetails({ ...loginDetails, identifier: e.target.value })} 
                required 
                autoComplete="off" autoCorrect="off" spellCheck="false" autoCapitalize="off"
              />
            </div>
            <div>
              <label className="block mb-2 text-sm font-medium text-gray-300">الرمز السري</label>
              <input type="password" className="w-full p-3 bg-gray-700 rounded-lg text-white" value={loginDetails.password} onChange={(e) => setLoginDetails({ ...loginDetails, password: e.target.value })} required autoComplete="current-password" />
            </div>
            <div className="text-center">
                <button type="button" onClick={() => setIsForgotPasswordOpen(true)} className="text-sm text-amber-400 hover:underline">هل نسيت كلمة المرور؟</button>
            </div>
          </div>
        );
      case 'register':
        if (settings.maintenanceMode.permanentCustomers) return renderMaintenanceMessage();
        return (
          <div className="space-y-4">
            <div>
                <label className="block mb-2 text-sm font-medium text-gray-300">اسم الماركت</label>
                <input type="text" className="w-full p-3 bg-gray-700 rounded-lg text-white" value={registerDetails.storeName} onChange={(e) => setRegisterDetails({ ...registerDetails, storeName: e.target.value })} required autoComplete="off" autoCorrect="off" spellCheck="false" autoCapitalize="off" />
              </div>
              <div>
                <label className="block mb-2 text-sm font-medium text-gray-300">العنوان</label>
                <textarea rows={2} className="w-full p-3 bg-gray-700 rounded-lg text-white resize-none" value={registerDetails.address} onChange={(e) => setRegisterDetails({ ...registerDetails, address: e.target.value })} required autoComplete="off" autoCorrect="off" spellCheck="false" autoCapitalize="off" />
              </div>
              <div>
                <label className="block mb-2 text-sm font-medium text-gray-300">رقم الهاتف</label>
                <input type="tel" className="w-full p-3 bg-gray-700 rounded-lg text-white" value={registerDetails.phoneNumber} onChange={(e) => setRegisterDetails({ ...registerDetails, phoneNumber: e.target.value })} required autoComplete="off" />
              </div>
              <div>
              <label className="block mb-2 text-sm font-medium text-gray-300">الرمز السري</label>
              <input type="password" className="w-full p-3 bg-gray-700 rounded-lg text-white" value={registerDetails.password} onChange={(e) => setRegisterDetails({ ...registerDetails, password: e.target.value })} required autoComplete="new-password" />
            </div>
          </div>
        );
    }
  };

  const renderForm = () => {
    switch (loginType) {
      case UserType.CUSTOMER:
        return (
            <>
                <div className="flex bg-gray-700 rounded-lg p-1 mb-6 space-x-1 rtl:space-x-reverse">
                    <CustomerModeButton label="تسجيل سريع" mode="guest" activeMode={customerMode} onClick={() => setCustomerMode('guest')} isVisible={showGuestCustomer && !settings.maintenanceMode.guestCustomers} />
                    <CustomerModeButton label="تسجيل دخول" mode="login" activeMode={customerMode} onClick={() => setCustomerMode('login')} isVisible={showPermanentCustomer && !settings.maintenanceMode.permanentCustomers} />
                    <CustomerModeButton label="حساب جديد" mode="register" activeMode={customerMode} onClick={() => setCustomerMode('register')} isVisible={showPermanentCustomer && !settings.maintenanceMode.permanentCustomers} />
                </div>
                {renderCustomerForm()}
            </>
        );
      case UserType.REPRESENTATIVE:
        if (settings.maintenanceMode.representatives) return renderMaintenanceMessage();
        return (
          <div className="space-y-4">
            <div>
              <label htmlFor="repName" className="block mb-2 text-sm font-medium text-gray-300">حساب المندوب</label>
              <input id="repName" type="text" className="w-full p-3 bg-gray-700 rounded-lg text-white" value={repDetails.name} onChange={(e) => setRepDetails({ ...repDetails, name: e.target.value })} required autoComplete="off" autoCorrect="off" spellCheck="false" autoCapitalize="off" />
            </div>
            <div>
              <label htmlFor="repPassword" className="block mb-2 text-sm font-medium text-gray-300">الرمز السري</label>
              <input id="repPassword" type="password" className="w-full p-3 bg-gray-700 rounded-lg text-white" value={repDetails.password} onChange={(e) => setRepDetails({ ...repDetails, password: e.target.value })} required autoComplete="current-password" />
            </div>
          </div>
        );
      case UserType.ADMIN:
        return (
          <div>
            <label htmlFor="adminCode" className="block mb-2 text-sm font-medium text-gray-300">رمز المشرف</label>
            <input id="adminCode" type="password" className="w-full p-3 bg-gray-700 rounded-lg text-white" value={adminCode} onChange={(e) => setAdminCode(e.target.value)} required autoComplete="current-password" />
          </div>
        );
    }
  };

  const isFormDisabled = useMemo(() => {
      if (loginType === UserType.REPRESENTATIVE) {
          return settings.maintenanceMode.representatives;
      }
      if (loginType === UserType.CUSTOMER) {
          if (customerMode === 'guest') return settings.maintenanceMode.guestCustomers;
          if (customerMode === 'login' || customerMode === 'register') return settings.maintenanceMode.permanentCustomers;
      }
      return false;
  }, [loginType, customerMode, settings.maintenanceMode]);

  return (
    <>
    {isForgotPasswordOpen && <ForgotPasswordModal onClose={() => setIsForgotPasswordOpen(false)} onForgotPasswordRequest={onForgotPasswordRequest} onResetPassword={onResetPassword} showSuccessMessage={showSuccessMessage} />}
    <div className="min-h-screen flex items-center justify-center bg-gray-900 p-4">
      <div className="w-full max-w-md mx-auto bg-gray-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="p-8">
            <div className="text-center mb-6">
                <h1 className="text-4xl font-bold text-white mb-2">مكتب القبلان</h1>
                <p className="text-amber-400">Office Al-Qaplan</p>
            </div>
            
            <div className="flex rounded-lg overflow-hidden mb-8">
                {(showGuestCustomer || showPermanentCustomer) && <TabButton type={UserType.CUSTOMER} label="حساب الزبون" activeType={loginType} onClick={setLoginType} />}
                {showRepresentative && <TabButton type={UserType.REPRESENTATIVE} label="حساب المندوب" activeType={loginType} onClick={setLoginType} />}
                <TabButton type={UserType.ADMIN} label="حساب المشرف" activeType={loginType} onClick={setLoginType} />
            </div>

            <form onSubmit={handleLogin} className="space-y-6">
                {renderForm()}
                {error && <p className="text-red-400 text-center">{error}</p>}
                <button 
                    type="submit" 
                    disabled={isFormDisabled}
                    className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-3 px-4 rounded-lg transition-transform duration-200 transform hover:scale-105 disabled:bg-gray-500 disabled:cursor-not-allowed disabled:transform-none">
                   تسجيل الدخول
                </button>
            </form>
        </div>
      </div>
    </div>
    </>
  );
};

export default Login;