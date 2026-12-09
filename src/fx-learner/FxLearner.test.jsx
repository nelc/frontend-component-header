/* eslint-disable react/prop-types */
import React from 'react';
import { getConfig, mergeConfig } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient, getHttpClient } from '@edx/frontend-platform/auth';
import { changeUserSessionLanguage, IntlProvider } from '@edx/frontend-platform/i18n';
import { AppContext } from '@edx/frontend-platform/react';
import { Context as ResponsiveContext } from 'react-responsive';
import {
  act, fireEvent, render, screen, waitFor,
} from '@testing-library/react';

import Header, { LearningHeader, FxLearnerFooter, isFxLearnerTheme } from '../index';
import { resetFxLearnerCache } from './api';
import {
  brandStyle, maskEmail, resolveUrl, socialHref,
} from './utils';

jest.mock('@edx/frontend-platform/auth');
jest.mock('@edunext/frontend-essentials', () => ({
  ProfileDataModal: () => null,
  LisanAI: () => <span data-testid="lisan-ai" />,
}));
jest.mock('@openedx/frontend-plugin-framework', () => ({
  PluginSlot: ({ id, children }) => <span data-testid={`slot-${id}`}>{children}</span>,
}));
jest.mock('@edx/frontend-platform/i18n', () => ({
  ...jest.requireActual('@edx/frontend-platform/i18n'),
  changeUserSessionLanguage: jest.fn(),
}));

const LMS = 'http://localhost:18000';

const SHELL = {
  active: true,
  logo_url: 'https://cdn.example.com/entity-logo.svg',
  site_name: { ar: 'منصة أبعاد', en: 'Abaad Platform' },
  short_name: { ar: 'أبعاد', en: 'Abaad' },
  parent_org: { ar: 'وزارة التعليم', en: 'Ministry of Education' },
  nav: [
    { title: { ar: 'الرئيسية', en: 'Home' }, url: '/', new_tab: false },
    { title: { ar: 'البرامج التدريبية', en: 'Programs' }, url: '/courses', new_tab: false },
    { title: { ar: 'عن المنصة', en: 'About' }, url: '/p/about', new_tab: false },
  ],
  footer: {
    links: [
      { title: { ar: 'سياسة الخصوصية', en: 'Privacy' }, url: '/p/privacy', new_tab: false },
      { title: { ar: 'الأسئلة الشائعة', en: 'FAQ' }, url: 'https://help.example.com/faq', new_tab: true },
    ],
    social: [
      { provider: 'twitter', value: 'abaad_sa' },
      { provider: 'youtube', value: 'https://www.youtube.com/@abaad' },
      { provider: 'unknown-net', value: 'x' },
    ],
    copyright: { ar: 'جميع الحقوق محفوظة لوزارة التعليم', en: 'All rights reserved to MOE' },
    site_label: { ar: 'موقع الوزارة', en: 'Ministry site' },
    site_url: 'https://moe.example.com',
  },
  help_url: '/faq',
  languages: ['ar', 'en'],
  default_language: 'ar',
  urls: {
    home: '/',
    catalog: '/courses',
    about: '/p/about',
    my: '/learner/my',
    certificates: '/learner/certificates',
    profile: '/learner/profile',
    login: `${LMS}/login`,
    logout: `${LMS}/logout`,
  },
};

const PROGRAMS = {
  stats: { in_progress: 2, completed: 1, certificates: 1 },
  resume: { title: 'Data Literacy', progress_percent: 40, resume_url: `${LMS}/learning/course/x` },
  results: [],
};

const USER = {
  userId: '7', username: 'secret_username', name: 'Abdulaziz Alotaibi', email: 'abdulaziz@example.com', roles: [],
};

const renderWith = (ui, { locale = 'en', user = null } = {}) => render(
  <ResponsiveContext.Provider value={{ width: 1280 }}>
    <IntlProvider locale={locale} messages={{}}>
      <AppContext.Provider value={{ authenticatedUser: user, config: getConfig() }}>
        {ui}
      </AppContext.Provider>
    </IntlProvider>
  </ResponsiveContext.Provider>,
);

const loginWithNext = () => `${LMS}/login?next=${encodeURIComponent(window.location.href)}`;
const HELP_SLOT = 'slot-org.openedx.frontend.layout.header_learning_help.v1';

let shellGet;
let programsGet;

beforeEach(() => {
  resetFxLearnerCache();
  jest.clearAllMocks();
  mergeConfig({
    FX_LEARNER_THEME: true,
    LMS_BASE_URL: LMS,
    LOGIN_URL: `${LMS}/login`,
    LOGOUT_URL: `${LMS}/logout`,
    LOGO_URL: 'https://platform.example.com/default-logo.svg',
    SITE_NAME: 'Platform Default',
    ACCOUNT_PROFILE_URL: 'http://localhost:1995',
    SITE_SUPPORTED_LANGUAGES: [],
  });
  shellGet = jest.fn().mockResolvedValue({ data: SHELL });
  programsGet = jest.fn().mockResolvedValue({ data: PROGRAMS });
  getHttpClient.mockReturnValue({ get: shellGet });
  getAuthenticatedHttpClient.mockReturnValue({ get: programsGet });
  window.history.pushState({}, '', '/');
});

afterEach(() => {
  mergeConfig({ FX_LEARNER_THEME: false });
});

describe('isFxLearnerTheme', () => {
  it.each([
    [undefined, false], [false, false], ['false', false], ['0', false], ['', false],
    [true, true], ['true', true], [1, true],
  ])('treats %p as %p', (value, expected) => {
    mergeConfig({ FX_LEARNER_THEME: value });
    expect(isFxLearnerTheme()).toBe(expected);
  });
});

describe('runtime switch', () => {
  it('keeps the stock headers when the flag is off, without any shell call', () => {
    mergeConfig({ FX_LEARNER_THEME: false });
    const { container, unmount } = renderWith(<Header />);
    expect(container.querySelector('.site-header-desktop')).toBeInTheDocument();
    expect(container.querySelector('.fx-header')).toBeNull();
    unmount();
    const learning = renderWith(<LearningHeader courseTitle="Course A" />);
    expect(learning.container.querySelector('.learning-header')).toBeInTheDocument();
    expect(screen.getByText('Course A')).toBeInTheDocument();
    expect(learning.container.querySelector('.fx-header')).toBeNull();
    expect(shellGet).not.toHaveBeenCalled();
  });

  it('renders the learner shell for the default and learning headers when the flag is on', async () => {
    const { container, unmount } = renderWith(<Header />);
    expect(container.querySelector('.site-header-desktop')).toBeNull();
    expect(container.querySelector('.fx-header')).toBeInTheDocument();
    await screen.findByText('Abaad');
    unmount();
    const learning = renderWith(<LearningHeader courseTitle="Course A" />);
    expect(learning.container.querySelector('.fx-header')).toBeInTheDocument();
    expect(learning.container.querySelector('.learning-header')).toBeNull();
    await screen.findByText('Abaad');
  });
});

describe('FxLearnerHeader, signed out', () => {
  it('shows logo, short name, parent org, nav and a sign-in button', async () => {
    const { container } = renderWith(<Header />);
    expect(await screen.findByText('Abaad')).toBeInTheDocument();
    expect(screen.getByText('Ministry of Education')).toBeInTheDocument();
    expect(container.querySelector('.fx-logo__mark img')).toHaveAttribute('src', SHELL.logo_url);
    const links = screen.getAllByRole('link').filter((a) => a.classList.contains('fx-nav__link'));
    expect(links.map((a) => a.textContent)).toEqual(['Home', 'Programs', 'About']);
    expect(links[1]).toHaveAttribute('href', `${LMS}/courses`);
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', loginWithNext());
    expect(container.querySelector('.fx-acct')).toBeNull();
    expect(shellGet).toHaveBeenCalledWith(`${LMS}/api/fx/theme/v1/shell/`);
    expect(programsGet).not.toHaveBeenCalled();
  });

  it('marks the current nav item and drops unsafe nav urls', async () => {
    const shell = {
      ...SHELL,
      nav: [
        { title: { en: 'Programs' }, url: 'http://localhost/courses', new_tab: false },
        { title: { en: 'Evil' }, url: 'javascript:alert(1)', new_tab: false }, // eslint-disable-line no-script-url
      ],
    };
    shellGet.mockResolvedValue({ data: shell });
    window.history.pushState({}, '', '/courses/course-v1:x/about');
    renderWith(<Header />);
    const programs = await screen.findByRole('link', { name: 'Programs' });
    expect(programs).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText('Evil')).toBeNull();
  });

  it('renders Arabic text and RTL direction for an ar locale, with Western digits', async () => {
    const { container } = renderWith(<Header />, { locale: 'ar' });
    expect(await screen.findByText('أبعاد')).toBeInTheDocument();
    expect(screen.getByText('وزارة التعليم')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'تسجيل الدخول' })).toBeInTheDocument();
    expect(container.querySelector('.fx-header')).toHaveAttribute('dir', 'rtl');
    expect(screen.getByRole('link', { name: 'البرامج التدريبية' })).toBeInTheDocument();
  });

  it('shows the short name as text when the entity has no logo (never the platform logo)', async () => {
    shellGet.mockResolvedValue({ data: { ...SHELL, logo_url: null } });
    const { container } = renderWith(<Header />);
    expect(await screen.findByText('Abaad')).toBeInTheDocument();
    expect(container.querySelector('.fx-logo img')).toBeNull();
  });

  it('is usable while the shell is still loading', () => {
    shellGet.mockReturnValue(new Promise(() => {}));
    const { container } = renderWith(<Header />);
    expect(container.querySelector('.fx-logo--loading')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('holds the place of the logo and the nav while the shell is loading, hidden from assistive technology', async () => {
    let resolve;
    shellGet.mockReturnValue(new Promise((r) => { resolve = r; }));
    const { container } = renderWith(<Header />);
    const logo = container.querySelector('.fx-logo--loading');
    expect(logo).toHaveAttribute('aria-hidden', 'true');
    expect(logo.querySelector('.fx-skel--mark')).toBeInTheDocument();
    expect(logo.querySelector('.fx-skel--title')).toBeInTheDocument();
    const nav = container.querySelector('.fx-nav--loading');
    expect(nav).toHaveAttribute('aria-hidden', 'true');
    expect(nav.querySelectorAll('.fx-nav__link')).toHaveLength(2);
    expect(screen.queryByRole('navigation')).toBeNull();
    await act(async () => { resolve({ data: SHELL }); });
    expect(await screen.findByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
    expect(container.querySelector('.fx-nav--loading')).toBeNull();
    expect(container.querySelector('.fx-skel')).toBeNull();
  });

  it('falls back to the platform logo and name when the shell call fails', async () => {
    shellGet.mockRejectedValue(new Error('boom'));
    const { container } = renderWith(<Header />);
    await waitFor(() => expect(container.querySelector('.fx-logo__mark img')).toBeInTheDocument());
    expect(container.querySelector('.fx-logo__mark img')).toHaveAttribute('src', getConfig().LOGO_URL);
    expect(screen.getByText('Platform Default')).toBeInTheDocument();
    expect(container.querySelector('.fx-nav')).toBeNull();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', loginWithNext());
  });

  it('sends the visitor back to the page they were on after signing in', async () => {
    window.history.pushState({}, '', '/learning/course/course-v1:a+b+c/block-v1:x?tab=1');
    renderWith(<LearningHeader />);
    await screen.findByText('Abaad');
    const href = screen.getByRole('link', { name: 'Sign in' }).getAttribute('href');
    const parsed = new URL(href);
    expect(`${parsed.origin}${parsed.pathname}`).toBe(`${LMS}/login`);
    expect(parsed.searchParams.get('next')).toBe(window.location.href);
    expect(window.location.href).toContain('/learning/course/course-v1:a+b+c/block-v1:x?tab=1');
  });

  it('caches the shell between renders', async () => {
    const first = renderWith(<Header />);
    await screen.findByText('Abaad');
    first.unmount();
    renderWith(<Header />);
    expect(screen.getByText('Abaad')).toBeInTheDocument(); // synchronous: served from cache
    expect(shellGet).toHaveBeenCalledTimes(1);
  });

  describe('with a shell kept from an earlier visit', () => {
    const KEY = `fx-learner-shell:v2:${LMS}`;
    const keep = (data, ageMs) => {
      resetFxLearnerCache();
      window.localStorage.setItem(KEY, JSON.stringify({ t: Date.now() - ageMs, data }));
    };
    const OLD = { ...SHELL, short_name: { ar: 'قديم', en: 'Old name' } };

    it('paints a fresh copy at once (new tab) without a request', () => {
      keep(SHELL, 60 * 1000);
      const { container } = renderWith(<Header />);
      expect(screen.getByText('Abaad')).toBeInTheDocument();
      expect(container.querySelector('.fx-skel')).toBeNull();
      expect(shellGet).not.toHaveBeenCalled();
    });

    it('paints an old copy at once, then refreshes it in the background', async () => {
      keep(OLD, 60 * 60 * 1000);
      const { container } = renderWith(<><Header /><FxLearnerFooter /></>);
      expect(screen.getByText('Old name')).toBeInTheDocument(); // complete header on the first paint
      expect(container.querySelector('.fx-skel')).toBeNull();
      expect(container.querySelector('footer.fx-footer')).toBeInTheDocument();
      expect(await screen.findByText('Abaad')).toBeInTheDocument();
      expect(shellGet).toHaveBeenCalledTimes(1); // header and footer share the request
      expect(JSON.parse(window.localStorage.getItem(KEY)).data.short_name.en).toBe('Abaad');
    });

    it('keeps the old copy on screen when the refresh fails', async () => {
      keep(OLD, 60 * 60 * 1000);
      shellGet.mockRejectedValue(new Error('boom'));
      renderWith(<Header />);
      await waitFor(() => expect(shellGet).toHaveBeenCalledTimes(1));
      await act(async () => {});
      expect(screen.getByText('Old name')).toBeInTheDocument();
      expect(screen.queryByText('Platform Default')).toBeNull();
    });

    it('ignores a copy that is too old or unreadable', async () => {
      keep(OLD, 8 * 24 * 60 * 60 * 1000);
      const first = renderWith(<Header />);
      expect(first.container.querySelector('.fx-logo--loading')).toBeInTheDocument();
      expect(await screen.findByText('Abaad')).toBeInTheDocument();
      first.unmount();
      resetFxLearnerCache();
      window.localStorage.setItem(KEY, '{not json');
      const second = renderWith(<Header />);
      expect(second.container.querySelector('.fx-logo--loading')).toBeInTheDocument();
      expect(await screen.findByText('Abaad')).toBeInTheDocument();
    });
  });
});

describe('FxLearnerHeader, skip link', () => {
  const addMain = (attrs) => {
    const main = document.createElement('main');
    Object.entries(attrs).forEach(([key, value]) => main.setAttribute(key, value));
    document.body.appendChild(main);
    return main;
  };

  afterEach(() => {
    document.querySelectorAll('main').forEach((node) => node.remove());
  });

  it.each([
    ['#main-content (learning MFE and most others)', { id: 'main-content' }],
    ['#main (learner hub)', { id: 'main' }],
    ['a main landmark with no id', {}],
  ])('moves focus to %s', async (_label, attrs) => {
    const main = addMain(attrs);
    renderWith(<LearningHeader />);
    await screen.findByText('Abaad');
    const skip = screen.getByRole('link', { name: 'Skip to main content' });
    expect(fireEvent.click(skip)).toBe(false); // handled: default navigation prevented
    expect(document.activeElement).toBe(main);
    expect(main).toHaveAttribute('tabindex', '-1');
  });

  it('keeps an existing tabindex and falls back to the plain anchor when there is no main region', async () => {
    renderWith(<Header />);
    await screen.findByText('Abaad');
    const skip = screen.getByRole('link', { name: 'Skip to main content' });
    expect(fireEvent.click(skip)).toBe(true);
    const main = addMain({ id: 'main-content', tabindex: '0' });
    fireEvent.click(skip);
    expect(document.activeElement).toBe(main);
    expect(main).toHaveAttribute('tabindex', '0');
  });
});

describe('learner shell page language', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('lang');
    document.documentElement.removeAttribute('dir');
  });

  it.each([
    ['ar', 'ar', 'rtl'], ['ar-SA', 'ar', 'rtl'], ['en', 'en', 'ltr'], ['en-US', 'en', 'ltr'],
  ])('sets <html lang dir> for the %s locale', async (locale, lang, dir) => {
    document.documentElement.setAttribute('lang', 'en-us'); // what the MFE's index.html ships
    renderWith(<Header />, { locale });
    await waitFor(() => expect(document.documentElement).toHaveAttribute('lang', lang));
    expect(document.documentElement).toHaveAttribute('dir', dir);
  });

  it('leaves <html> alone when the learner theme is off', () => {
    mergeConfig({ FX_LEARNER_THEME: false });
    document.documentElement.setAttribute('lang', 'en-us');
    renderWith(<Header />);
    expect(document.documentElement).toHaveAttribute('lang', 'en-us');
    expect(document.documentElement).not.toHaveAttribute('dir');
  });
});

describe('learner shell brand colour', () => {
  it('marks the page while the learner shell is mounted, and only then', async () => {
    expect(document.documentElement).not.toHaveClass('fx-learner-theme');
    const { unmount } = renderWith(<Header />);
    await screen.findByText('Abaad');
    expect(document.documentElement).toHaveClass('fx-learner-theme');
    unmount();
    expect(document.documentElement).not.toHaveClass('fx-learner-theme');

    mergeConfig({ FX_LEARNER_THEME: false });
    renderWith(<Header />);
    expect(document.documentElement).not.toHaveClass('fx-learner-theme');
  });

  it('keeps the default green when the shell has no brand_color', async () => {
    const { container } = renderWith(<><Header /><FxLearnerFooter /></>);
    await screen.findByText('Abaad');
    expect(container.querySelector('.fx-header')).not.toHaveAttribute('style');
    expect(container.querySelector('.fx-footer')).not.toHaveAttribute('style');
  });

  it('applies the tenant colour and derived shades to header and footer', async () => {
    shellGet.mockResolvedValue({ data: { ...SHELL, brand_color: '#7a1f5c' } });
    const { container } = renderWith(<><Header /><FxLearnerFooter /></>);
    await screen.findByText('Abaad');
    await waitFor(() => expect(container.querySelector('footer.fx-footer')).toBeInTheDocument());
    ['.fx-header', '.fx-footer'].forEach((selector) => {
      const { style } = container.querySelector(selector);
      expect(style.getPropertyValue('--fx-brand')).toBe('#7a1f5c');
      expect(style.getPropertyValue('--fx-brand-hover')).toBe('#64194b'); // 82 % of the colour over black
      expect(style.getPropertyValue('--fx-brand-soft')).toBe('color-mix(in srgb, #7a1f5c 6%, #fff)');
      expect(style.getPropertyValue('--fx-brand-line')).toBe('color-mix(in srgb, #7a1f5c 45%, #fff)');
    });
  });

  it.each([
    [null], [''], ['red'], ['#12345'], ['#7a1f5c; background: url(x)'], ['rgb(1,2,3)'], [42],
  ])('ignores %p', (value) => {
    expect(brandStyle(value)).toBeUndefined();
  });

  it('gives the hover shade as a plain hex, and the design token for the default green', () => {
    expect(brandStyle('#1B8354')['--fx-brand-hover']).toBe('#166a45');
    expect(brandStyle('#fff')['--fx-brand-hover']).toBe('#d1d1d1');
    expect(brandStyle('#000000')['--fx-brand-hover']).toBe('#000000');
  });

  it('accepts short and long hex', () => {
    expect(brandStyle('#abc')['--fx-brand']).toBe('#abc');
    expect(brandStyle(' #1B8354 ')['--fx-brand']).toBe('#1B8354');
  });
});

describe('FxLearnerHeader standing in for the learning header', () => {
  it('keeps the Lisan AI assistant when it is enabled, and only then', async () => {
    const off = renderWith(<LearningHeader />);
    await screen.findByText('Abaad');
    expect(screen.queryByTestId('lisan-ai')).toBeNull();
    off.unmount();
    mergeConfig({ LISAN_AI_ENABLED: true });
    try {
      const on = renderWith(<LearningHeader />);
      expect(screen.getByTestId('lisan-ai')).toBeInTheDocument();
      on.unmount();
      renderWith(<Header />); // the default header never had the assistant
      expect(screen.queryByTestId('lisan-ai')).toBeNull();
    } finally {
      mergeConfig({ LISAN_AI_ENABLED: false });
    }
  });

  it('keeps the help plugin slot for signed-in learners, as the stock learning header does', async () => {
    const signedIn = renderWith(<LearningHeader />, { user: USER });
    await screen.findByText('Abaad');
    expect(screen.getByTestId(HELP_SLOT)).toBeInTheDocument();
    signedIn.unmount();
    const noMenu = renderWith(<LearningHeader showUserDropdown={false} />, { user: USER });
    expect(screen.queryByTestId(HELP_SLOT)).toBeNull();
    noMenu.unmount();
    const anonymous = renderWith(<LearningHeader />);
    expect(screen.queryByTestId(HELP_SLOT)).toBeNull();
    anonymous.unmount();
    renderWith(<Header />, { user: USER });
    expect(screen.queryByTestId(HELP_SLOT)).toBeNull();
  });
});

describe('FxLearnerHeader standing in for the learning header: course and language', () => {
  it('shows the course name only, without the org or the course code', async () => {
    const { container } = renderWith(
      <LearningHeader courseOrg="shareresources" courseNumber="CMTPIBCAB" courseTitle="Data Literacy" />,
      { user: USER },
    );
    await screen.findByText('Abaad');
    expect(container.querySelector('.fx-course')).toHaveTextContent('Data Literacy');
    expect(document.body).not.toHaveTextContent('shareresources');
    expect(document.body).not.toHaveTextContent('CMTPIBCAB');
  });

  it('shows no course name outside the learning header', async () => {
    const { container } = renderWith(<Header courseTitle="Data Literacy" />);
    await screen.findByText('Abaad');
    expect(container.querySelector('.fx-course')).toBeNull();
  });

  it('uses the same text language toggle as the other learner pages, not the stock dropdown', async () => {
    mergeConfig({ ENABLE_HEADER_LANG_SELECTOR: true, SITE_SUPPORTED_LANGUAGES: ['ar', 'en'] });
    try {
      const { container } = renderWith(<LearningHeader courseTitle="Course A" />, { locale: 'ar', user: USER });
      const toggle = await screen.findByRole('button', { name: 'تغيير اللغة' });
      expect(toggle).toHaveClass('fx-lang');
      expect(toggle).toHaveTextContent('English');
      expect(container.querySelector('.language-selector')).toBeNull();
    } finally {
      mergeConfig({ ENABLE_HEADER_LANG_SELECTOR: false, SITE_SUPPORTED_LANGUAGES: [] });
    }
  });
});

describe('FxLearnerHeader, language toggle', () => {
  it('offers English on an Arabic page and switches without leaving the page', async () => {
    renderWith(<Header />, { locale: 'ar' });
    const toggle = await screen.findByRole('button', { name: 'تغيير اللغة' });
    expect(toggle).toHaveTextContent('English');
    fireEvent.click(toggle);
    expect(changeUserSessionLanguage).toHaveBeenCalledWith('en');
  });

  it('offers Arabic on an English page', async () => {
    renderWith(<Header />, { locale: 'en' });
    const toggle = await screen.findByRole('button', { name: 'Change language' });
    expect(toggle).toHaveTextContent('العربية');
    fireEvent.click(toggle);
    expect(changeUserSessionLanguage).toHaveBeenCalledWith('ar');
  });

  it('is hidden when only one language is available', async () => {
    shellGet.mockResolvedValue({ data: { ...SHELL, languages: ['ar'] } });
    renderWith(<Header />, { locale: 'ar' });
    await screen.findByText('أبعاد');
    expect(screen.queryByRole('button', { name: 'تغيير اللغة' })).toBeNull();
  });
});

describe('FxLearnerHeader, signed in', () => {
  it('shows the avatar initial and the full name, never the username', async () => {
    const { container } = renderWith(<Header />, { user: USER });
    await screen.findByText('Abaad');
    expect(screen.getByText('Abdulaziz Alotaibi')).toBeInTheDocument();
    expect(container.querySelector('.fx-avatar')).toHaveTextContent('A');
    expect(screen.queryByText(/secret_username/)).toBeNull();
    expect(screen.queryByRole('link', { name: 'Sign in' })).toBeNull();
  });

  it('opens the account menu with name, masked email, resume card, counts, links and red sign-out', async () => {
    const { container } = renderWith(<Header />, { user: USER });
    await screen.findByText('Abaad');
    await waitFor(() => expect(programsGet).toHaveBeenCalledWith(`${LMS}/api/fx/learner/v1/programs/`));
    expect(container.querySelector('.fx-acct__menu')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Abdulaziz Alotaibi' }));

    const menu = container.querySelector('.fx-acct__menu');
    expect(menu).toHaveTextContent('Abdulaziz Alotaibi');
    expect(menu).toHaveTextContent('a***@example.com');
    expect(menu).not.toHaveTextContent('secret_username');

    const resume = screen.getByRole('link', { name: /Continue where you left off/ });
    expect(resume).toHaveAttribute('href', PROGRAMS.resume.resume_url);
    expect(resume).toHaveTextContent('Data Literacy');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '40');

    const programs = screen.getByRole('link', { name: /My programs/ });
    expect(programs).toHaveAttribute('href', `${LMS}/learner/my`);
    expect(programs).toHaveTextContent('2');
    const certs = screen.getByRole('link', { name: /My certificates/ });
    expect(certs).toHaveAttribute('href', `${LMS}/learner/certificates`);
    expect(certs).toHaveTextContent('1');
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', `${LMS}/learner/profile`);
    expect(screen.getByRole('link', { name: 'Help' })).toHaveAttribute('href', `${LMS}/faq`);
    const out = screen.getByRole('link', { name: 'Sign out' });
    expect(out).toHaveAttribute('href', `${LMS}/logout`);
    expect(out).toHaveClass('fx-acct__item--out');
  });

  it.each([
    ['/learning/course/course-v1:a+b+c/home', `${LMS}/learning/course/course-v1:a+b+c/home`],
    ['https://demo.example.com/learning/course/course-v1:a+b+c/home', 'https://demo.example.com/learning/course/course-v1:a+b+c/home'],
  ])('points the resume card at the learning MFE course home (%s)', async (resumeUrl, expected) => {
    programsGet.mockResolvedValue({ data: { ...PROGRAMS, resume: { ...PROGRAMS.resume, resume_url: resumeUrl } } });
    renderWith(<Header />, { user: USER });
    await screen.findByText('Abaad');
    await waitFor(() => expect(programsGet).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Abdulaziz Alotaibi' }));
    expect(screen.getByRole('link', { name: /Continue where you left off/ })).toHaveAttribute('href', expected);
  });

  it('leaves the resume card out when its URL is not a safe link', async () => {
    // eslint-disable-next-line no-script-url
    programsGet.mockResolvedValue({ data: { ...PROGRAMS, resume: { ...PROGRAMS.resume, resume_url: 'javascript:alert(1)' } } });
    const { container } = renderWith(<Header />, { user: USER });
    await screen.findByText('Abaad');
    await waitFor(() => expect(programsGet).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Abdulaziz Alotaibi' }));
    expect(container.querySelector('.fx-acct__menu')).toBeInTheDocument();
    expect(container.querySelector('.fx-acct__resume')).toBeNull();
  });

  it('closes the menu on Escape', async () => {
    const { container } = renderWith(<Header />, { user: USER });
    await screen.findByText('Abaad');
    fireEvent.click(screen.getByRole('button', { name: 'Abdulaziz Alotaibi' }));
    expect(container.querySelector('.fx-acct__menu')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(container.querySelector('.fx-acct__menu')).toBeNull();
  });

  it('still renders the menu (without counts or resume) when the programs call fails', async () => {
    programsGet.mockRejectedValue(new Error('403'));
    const { container } = renderWith(<Header />, { user: USER });
    await screen.findByText('Abaad');
    await waitFor(() => expect(programsGet).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Abdulaziz Alotaibi' }));
    expect(container.querySelector('.fx-acct__resume')).toBeNull();
    expect(container.querySelector('.fx-acct__item em')).toBeNull();
    expect(screen.getByRole('link', { name: 'My programs' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign out' })).toBeInTheDocument();
  });

  it('names the account button by the full name and describes it as the account menu', async () => {
    renderWith(<Header />, { user: USER });
    await screen.findByText('Abaad');
    const button = screen.getByRole('button', { name: 'Abdulaziz Alotaibi' });
    expect(button).not.toHaveAttribute('aria-label');
    expect(button).toHaveAccessibleDescription('Account menu');
    expect(screen.queryByRole('button', { name: 'Account menu' })).toBeNull();
    fireEvent.click(button);
    expect(screen.getByRole('group', { name: 'Account menu' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Progress 40%' })).toBeInTheDocument();
  });

  describe('with the name from the learner API', () => {
    const user = {
      full_name: 'Abdulaziz Saad Alotaibi', first_name: 'Abdulaziz', arabic_name: 'عبدالعزيز سعد العتيبي',
    };

    it('shows the Arabic full name on an Arabic page, in the button and the menu', async () => {
      programsGet.mockResolvedValue({ data: { ...PROGRAMS, user } });
      const { container } = renderWith(<Header />, { locale: 'ar', user: USER });
      const button = await screen.findByRole('button', { name: 'عبدالعزيز سعد العتيبي' });
      expect(container.querySelector('.fx-avatar')).toHaveTextContent('ع');
      fireEvent.click(button);
      expect(container.querySelector('.fx-acct__who b')).toHaveTextContent('عبدالعزيز سعد العتيبي');
      expect(document.body).not.toHaveTextContent('secret_username');
    });

    it('shows the full name on an English page', async () => {
      programsGet.mockResolvedValue({ data: { ...PROGRAMS, user } });
      renderWith(<Header />, { locale: 'en', user: USER });
      expect(await screen.findByRole('button', { name: 'Abdulaziz Saad Alotaibi' })).toBeInTheDocument();
      expect(screen.queryByText('عبدالعزيز سعد العتيبي')).toBeNull();
    });

    it('falls back to the full name on an Arabic page when there is no Arabic name', async () => {
      programsGet.mockResolvedValue({ data: { ...PROGRAMS, user: { ...user, arabic_name: null } } });
      renderWith(<Header />, { locale: 'ar', user: USER });
      expect(await screen.findByRole('button', { name: 'Abdulaziz Saad Alotaibi' })).toBeInTheDocument();
    });

    it('shows the same name in the learning header, never the username', async () => {
      programsGet.mockResolvedValue({ data: { ...PROGRAMS, user } });
      renderWith(<LearningHeader courseTitle="Course A" />, { locale: 'ar', user: USER });
      expect(await screen.findByRole('button', { name: 'عبدالعزيز سعد العتيبي' })).toBeInTheDocument();
      expect(document.body).not.toHaveTextContent('secret_username');
    });
  });

  it('uses a generic label when the user has no name on record', async () => {
    renderWith(<Header />, { user: { ...USER, name: undefined } });
    await screen.findByText('Abaad');
    expect(screen.getByText('My account')).toBeInTheDocument();
    expect(screen.queryByText(/secret_username/)).toBeNull();
  });

  it('builds the menu from the platform config when the shell call fails', async () => {
    shellGet.mockRejectedValue(new Error('boom'));
    renderWith(<Header />, { user: USER });
    await waitFor(() => expect(screen.getByText('Platform Default')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Abdulaziz Alotaibi' }));
    expect(screen.getByRole('link', { name: /My programs/ })).toHaveAttribute('href', `${LMS}/dashboard`);
    expect(screen.getByRole('link', { name: 'Sign out' })).toHaveAttribute('href', `${LMS}/logout`);
    expect(screen.queryByRole('link', { name: 'Help' })).toBeNull();
  });

  it('hides the account area when showUserDropdown is false', async () => {
    const { container } = renderWith(<LearningHeader showUserDropdown={false} />, { user: USER });
    await screen.findByText('Abaad');
    expect(container.querySelector('.fx-acct')).toBeNull();
    expect(programsGet).not.toHaveBeenCalled();
  });

  it('translates the menu for an ar locale', async () => {
    renderWith(<Header />, { locale: 'ar', user: USER });
    await screen.findByText('أبعاد');
    fireEvent.click(screen.getByRole('button', { name: 'Abdulaziz Alotaibi' }));
    expect(screen.getByText('أكمل من حيث توقفت')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /برامجي/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /شهاداتي/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'الملف الشخصي' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'المساعدة' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'تسجيل الخروج' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abdulaziz Alotaibi' })).toHaveAccessibleDescription('قائمة الحساب');
    expect(screen.getByRole('progressbar', { name: 'التقدّم 40%' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'الانتقال إلى المحتوى الرئيسي' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /المحتوى الرئيسي/ })).toHaveLength(1);
  });
});

describe('FxLearnerFooter', () => {
  it('renders links, social icons, copyright and the entity site', async () => {
    const { container } = renderWith(<FxLearnerFooter />);
    expect(await screen.findByText('All rights reserved to MOE')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', `${LMS}/p/privacy`);
    const faq = screen.getByRole('link', { name: /FAQ/ });
    expect(faq).toHaveAttribute('target', '_blank');
    expect(faq).toHaveAttribute('rel', 'noopener noreferrer');
    const site = screen.getByRole('link', { name: /Ministry site/ });
    expect(site).toHaveAttribute('href', 'https://moe.example.com/');
    expect(site).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'X' })).toHaveAttribute('href', 'https://x.com/abaad_sa');
    expect(screen.getByRole('link', { name: 'YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/@abaad');
    expect(container.querySelectorAll('.fx-foot__social a')).toHaveLength(2);
    expect(screen.getByRole('contentinfo', { name: 'Footer' })).toBeInTheDocument();
  });

  it('marks every link that opens a new tab with the external icon and a spoken hint, and no other link', async () => {
    renderWith(<FxLearnerFooter />);
    await screen.findByText('All rights reserved to MOE');
    const faq = screen.getByRole('link', { name: 'FAQ (opens in a new tab)' });
    expect(faq.querySelector('.fx-ext svg')).toHaveAttribute('aria-hidden', 'true');
    const site = screen.getByRole('link', { name: 'Ministry site (opens in a new tab)' });
    expect(site.querySelector('.fx-ext svg')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Privacy' }).querySelector('.fx-ext')).toBeNull();
  });

  it('falls back to the same copyright line as the LMS footer when the tenant wrote none', async () => {
    shellGet.mockResolvedValue({ data: { ...SHELL, footer: { ...SHELL.footer, copyright: { ar: '', en: '' } } } });
    const { container, unmount } = renderWith(<FxLearnerFooter />, { locale: 'ar' });
    await waitFor(() => expect(container.querySelector('.fx-foot__rights')).toBeInTheDocument());
    expect(container.querySelector('.fx-foot__rights'))
      .toHaveTextContent(`جميع الحقوق محفوظة © ${new Date().getFullYear()} أبعاد`);
    unmount();
  });

  it('is Arabic and RTL for an ar locale', async () => {
    const { container } = renderWith(<FxLearnerFooter />, { locale: 'ar' });
    expect(await screen.findByText('جميع الحقوق محفوظة لوزارة التعليم')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'سياسة الخصوصية' })).toBeInTheDocument();
    expect(container.querySelector('.fx-footer')).toHaveAttribute('dir', 'rtl');
  });

  it('holds its place while loading and renders a minimal copyright line if the shell call fails', async () => {
    let reject;
    shellGet.mockReturnValue(new Promise((_, r) => { reject = r; }));
    const { container } = renderWith(<FxLearnerFooter />);
    expect(container.querySelector('footer')).toBeNull();
    expect(container.querySelector('.fx-footer--loading')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('contentinfo')).toBeNull();
    await act(async () => { reject(new Error('boom')); });
    await waitFor(() => expect(container.querySelector('footer.fx-footer')).toBeInTheDocument());
    expect(container.querySelector('.fx-footer--loading')).toBeNull();
    expect(container.querySelector('.fx-foot__rights')).toHaveTextContent(/All rights reserved © \d{4} Platform Default/);
    expect(container.querySelector('.fx-foot__links')).toBeNull();
    expect(container.querySelector('.fx-foot__social')).toBeNull();
  });
});

describe('utils', () => {
  it('masks emails', () => {
    expect(maskEmail('ali@example.com')).toBe('a***@example.com');
    expect(maskEmail('nope')).toBe('');
  });

  it('only resolves safe urls, relative to the LMS', () => {
    expect(resolveUrl('/courses')).toBe(`${LMS}/courses`);
    expect(resolveUrl('https://a.example.com/x')).toBe('https://a.example.com/x');
    expect(resolveUrl('javascript:alert(1)')).toBeNull(); // eslint-disable-line no-script-url
    expect(resolveUrl('data:text/html,hi')).toBeNull();
    expect(resolveUrl('')).toBeNull();
  });

  it('builds social links from handles or urls and rejects unknown providers', () => {
    expect(socialHref('twitter', '@abaad')).toBe('https://x.com/abaad');
    expect(socialHref('snapchat', 'abaad')).toBe('https://www.snapchat.com/add/abaad');
    expect(socialHref('instagram', 'https://instagram.com/abaad')).toBe('https://instagram.com/abaad');
    expect(socialHref('myspace', 'abaad')).toBeNull();
  });
});
