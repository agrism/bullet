(() => {
  const header = document.querySelector('.header');
  const burger = document.querySelector('.header__burger');
  const menuWrap = document.querySelector('.header__main');
  const burgerDrawer = document.querySelector('.header__main-burger');
  const nav = document.getElementById('main-nav');

  if (header) {
    const forceScrolled = header.classList.contains('header--solid');
    let ticking = false;
    const syncScroll = () => {
      ticking = false;
      if (forceScrolled || window.scrollY > 20) {
        header.classList.add('scrolled');
      } else {
        header.classList.remove('scrolled');
      }
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(syncScroll);
      }
    };
    if (!forceScrolled) {
      window.addEventListener('scroll', onScroll, { passive: true });
      // Check initial scroll position only after first frame without forcing layout on parse
      requestAnimationFrame(() => {
        if (window.scrollY > 20) header.classList.add('scrolled');
      });
    }
  }

  if (burger && header && menuWrap) {
    burger.addEventListener('click', () => {
      const isOpen = header.classList.toggle('open');
      burger.classList.toggle('open', isOpen);
      menuWrap.classList.toggle('open', isOpen);
      burgerDrawer?.classList.toggle('open', isOpen);
      burger.setAttribute('aria-expanded', String(isOpen));
      document.body.style.overflow = isOpen ? 'hidden' : '';
    });
  }

  if (nav) {
    // Highlight active route
    const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
    nav.querySelectorAll('.menu-item > a').forEach((link) => {
      const href = (link.getAttribute('href') || '').replace(/\/+$/, '') || '/';
      if (href === currentPath) {
        link.parentElement.classList.add('current-menu-item');
      }
    });

    // Mobile accordion dropdown panels matching mobile-dropdown.css
    nav.querySelectorAll('.menu-item-has-children').forEach((item) => {
      const trigger = item.querySelector(':scope > a');
      const sub = item.querySelector(':scope > .sub-menu');
      if (!trigger || !sub) return;

      const panel = document.createElement('div');
      panel.className = 'mobile-dropdown-panel';
      panel.hidden = true;

      const overviewLink = document.createElement('a');
      overviewLink.className = 'mobile-dropdown-panel__link';
      overviewLink.href = trigger.getAttribute('href') || '#';
      overviewLink.textContent = `Visas: ${trigger.textContent.trim()}`;
      panel.appendChild(overviewLink);

      sub.querySelectorAll('a').forEach((subLink) => {
        const a = document.createElement('a');
        a.className = 'mobile-dropdown-panel__link';
        a.href = subLink.getAttribute('href') || '#';
        a.textContent = subLink.textContent.trim();
        panel.appendChild(a);
      });

      item.insertAdjacentElement('afterend', panel);

      trigger.addEventListener('click', (e) => {
        if (window.innerWidth > 991) return;
        e.preventDefault();
        const willOpen = !item.classList.contains('is-open');
        item.classList.toggle('is-open', willOpen);
        panel.hidden = !willOpen;
      });
    });
  }
})();
