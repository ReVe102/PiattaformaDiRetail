import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

const scrollPositions = {};
const RESTORE_SCROLL_PAGES = ['/catalog', '/search'];

export default function ScrollToTop() {
    const { pathname } = useLocation();
    const prevPathname = useRef(null);

    useEffect(() => {
        const prev = prevPathname.current;

        console.log('--- ScrollToTop ---');
        console.log('prev:', prev);
        console.log('pathname:', pathname);
        console.log('scrollY al mount:', window.scrollY);
        console.log('scrollHeight:', document.documentElement.scrollHeight);
        console.log('posizione salvata:', scrollPositions[pathname]);

        if (prev && prev !== pathname && RESTORE_SCROLL_PAGES.some(p => prev.startsWith(p))) {
            scrollPositions[prev] = window.scrollY;
            console.log('✅ Salvata posizione per', prev, ':', scrollPositions[prev]);
        }

        prevPathname.current = pathname;

        const comingFromProduct = prev?.startsWith('/product/');
        const goingToRestorePage = RESTORE_SCROLL_PAGES.some(p => pathname.startsWith(p));

        console.log('comingFromProduct:', comingFromProduct);
        console.log('goingToRestorePage:', goingToRestorePage);

        if (comingFromProduct && goingToRestorePage && scrollPositions[pathname] !== undefined) {
            const target = scrollPositions[pathname];
            console.log('🎯 Ripristino scroll a:', target);
            let attempts = 0;
            const interval = setInterval(() => {
                const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
                console.log(`Tentativo ${attempts}: maxScroll=${maxScroll}, target=${target}`);
                if (maxScroll >= target || attempts > 30) {
                    window.scrollTo(0, target);
                    console.log('✅ Scroll eseguito a:', target);
                    clearInterval(interval);
                }
                attempts++;
            }, 50);
            return () => clearInterval(interval);
        } else {
            console.log('⬆️ Scroll in cima');
            window.scrollTo(0, 0);
            if (goingToRestorePage) {
                delete scrollPositions[pathname];
            }
        }
    }, [pathname]);

    return null;
}