import React, { createContext, useState, useContext, useEffect, useMemo, useCallback } from 'react';

// No direct imports for JSON files here. We will fetch them.
// import ar from '/locales/ar.json';
// import en from '/locales/en.json';
// import tr from '/locales/tr.json';
// import ku from '/locales/ku.json';

// Define the shape of a translation object
type TranslationData = Record<string, any>;

const translationsData: Record<Language, TranslationData | null> = {
    ar: null, en: null, tr: null, ku: null
};

export const supportedLanguages = [
    { code: 'ar', name: 'العربية' },
    { code: 'en', name: 'English' },
    { code: 'tr', name: 'Türkçe' },
    { code: 'ku', name: 'Kurdî' },
];

type Language = 'ar' | 'en' | 'tr' | 'ku';

interface LanguageContextType {
    language: Language;
    setLanguage: (language: Language) => void;
    t: (key: string, options?: Record<string, string | number>) => string;
    loading: boolean; // Add loading state
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [language, setLanguageState] = useState<Language>('ar');
    const [translationsLoaded, setTranslationsLoaded] = useState<boolean>(false); // Track if all initial translations are loaded

    useEffect(() => {
        const loadTranslations = async () => {
            const localeCodes = supportedLanguages.map(lang => lang.code);
            const fetchPromises = localeCodes.map(async (code) => {
                if (!translationsData[code as Language]) { // Only fetch if not already loaded
                    try {
                        const response = await fetch(`/locales/${code}.json`);
                        if (!response.ok) {
                            throw new Error(`Failed to load /locales/${code}.json: ${response.statusText}`);
                        }
                        translationsData[code as Language] = await response.json();
                    } catch (error) {
                        console.error(`Error loading translation file for ${code}:`, error);
                        // Fallback to empty object or a default if loading fails
                        translationsData[code as Language] = {};
                    }
                }
            });
            await Promise.all(fetchPromises);
            setTranslationsLoaded(true);

            // Set initial language from localStorage or browser
            const savedLang = localStorage.getItem('language') as Language;
            if (savedLang && ['ar', 'en', 'tr', 'ku'].includes(savedLang)) {
                setLanguageState(savedLang);
            } else {
                const browserLang = navigator.language.split('-')[0] as Language;
                if (['ar', 'en', 'tr', 'ku'].includes(browserLang)) {
                    setLanguageState(browserLang);
                } else {
                    setLanguageState('ar');
                }
            }
        };

        loadTranslations();
    }, []);

    const setLanguage = (lang: Language) => {
        setLanguageState(lang);
        localStorage.setItem('language', lang);
    };

    useEffect(() => {
        document.documentElement.lang = language;
        document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    }, [language]);
    
    const t = useCallback((key: string, options?: Record<string, string | number>): string => {
        if (!translationsLoaded) return key; // Return key while translations are loading

        const keys = key.split('.');
        let translation = (translationsData[language] as any);
        for (const k of keys) {
            translation = translation?.[k];
            if (translation === undefined) {
                let fallbackTranslation = (translationsData['en'] as any); // Fallback to English
                 for (const fk of keys) {
                     fallbackTranslation = fallbackTranslation?.[fk];
                     if(fallbackTranslation === undefined) return key; // If English fallback also fails, return key
                 }
                 translation = fallbackTranslation;
                 break;
            }
        }
        
        let result = String(translation || key);
        
        if (options && typeof result === 'string') {
            Object.keys(options).forEach(optKey => {
                result = result.replace(`{{${optKey}}}`, String(options[optKey]));
            });
        }
        
        return result;
    }, [language, translationsLoaded]); // t depends on language and translationsLoaded


    const value = useMemo(() => ({ language, setLanguage, t, loading: !translationsLoaded }), [language, setLanguage, t, translationsLoaded]);

    return (
        <LanguageContext.Provider value={value}>
            {children}
        </LanguageContext.Provider>
    );
};

export const useTranslation = () => {
    const context = useContext(LanguageContext);
    if (context === undefined) {
        throw new Error('useTranslation must be used within a LanguageProvider');
    }
    return context;
};