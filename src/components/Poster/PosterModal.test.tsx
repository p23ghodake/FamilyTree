import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import toast from 'react-hot-toast';
import { useFamilyTree } from '../../context/FamilyTreeContext';
import { useLanguage } from '../../context/LanguageContext';
import { translations } from '../../i18n/translations';
import { processAllFamilyData } from '../../processing/dataProcessor';
import PosterModal from './PosterModal';
import * as posterArt from './posterArt';

jest.mock('../../context/FamilyTreeContext', () => ({
  ...jest.requireActual('../../context/FamilyTreeContext'), useFamilyTree: jest.fn(),
}));
jest.mock('../../context/LanguageContext', () => ({ useLanguage: jest.fn() }));
jest.mock('../../lib/AuthContext', () => ({ useAuth: () => ({ isAdmin: true }) }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn() } }));

const t = translations.en;
const measureText = jest.fn((value: string) => ({ width: Array.from(value).length * 8 }));
const data = processAllFamilyData({ familyTrees: [{
  familyTreeId: 'test', familyTreeDisplayName: 'Example Family',
  members: [
    { id: 'dad', firstName: 'Ramchandra Vithoba', firstName_mr: 'रामचंद्र विठोबा', lastName: 'Family', gender: 'male', birthYear: 1930, deathYear: 2000 },
    { id: 'mom', firstName: 'Sita', firstName_mr: 'सीता', lastName: 'Family', gender: 'female', birthYear: 1935, deathYear: null },
    { id: 'son', firstName: 'Lav', firstName_mr: 'लव', lastName: 'Family', gender: 'male', birthYear: 1960, deathYear: null },
    { id: 'daughter', firstName: 'Uma', firstName_mr: 'उमा', lastName: 'Family', gender: 'female', birthYear: 1965, deathYear: null },
  ],
  relationships: {
    spouses: [{ spouse1Id: 'dad', spouse2Id: 'mom' }],
    parentChild: [{ parentId: 'dad', childId: 'son' }, { parentId: 'dad', childId: 'daughter' }],
  },
}] });
const descriptors = {
  width: Object.getOwnPropertyDescriptor(window, 'innerWidth'),
  height: Object.getOwnPropertyDescriptor(window, 'innerHeight'),
  media: Object.getOwnPropertyDescriptor(window, 'matchMedia'),
  fetch: Object.getOwnPropertyDescriptor(globalThis, 'fetch'),
  fonts: Object.getOwnPropertyDescriptor(document, 'fonts'),
  objectUrl: Object.getOwnPropertyDescriptor(URL, 'createObjectURL'),
  revokeUrl: Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL'),
  decode: Object.getOwnPropertyDescriptor(Image.prototype, 'decode'),
};
let context: { state: { selectedMemberId: string | null }; currentTree: typeof data.familyTreesStyled[0] | null };

beforeEach(() => {
  jest.clearAllMocks();
  measureText.mockImplementation(value => ({ width: Array.from(value).length * 8 }));
  context = { state: { selectedMemberId: 'dad' }, currentTree: data.familyTreesStyled[0] };
  (useFamilyTree as jest.Mock).mockImplementation(() => context);
  (useLanguage as jest.Mock).mockReturnValue({ lang: 'en', t });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 768 });
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: undefined });
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    font: '', measureText: (value: string) => measureText(value), drawImage: jest.fn(),
  } as unknown as CanvasRenderingContext2D);
});

afterEach(() => {
  jest.restoreAllMocks();
  const restore = (object: object, property: string, descriptor?: PropertyDescriptor) => {
    if (descriptor) Object.defineProperty(object, property, descriptor);
    else Reflect.deleteProperty(object, property);
  };
  restore(window, 'innerWidth', descriptors.width);
  restore(window, 'innerHeight', descriptors.height);
  restore(window, 'matchMedia', descriptors.media);
  restore(globalThis, 'fetch', descriptors.fetch);
  restore(document, 'fonts', descriptors.fonts);
  restore(URL, 'createObjectURL', descriptors.objectUrl);
  restore(URL, 'revokeObjectURL', descriptors.revokeUrl);
  restore(Image.prototype, 'decode', descriptors.decode);
});

describe('poster UX', () => {
it('requires configuration before creating the poster and includes a language option', () => {
  render(<PosterModal onClose={jest.fn()} initialStep="configure" />);
  expect(screen.getByRole('heading', { name: t.posterConfigure })).toBeTruthy();
  expect(screen.queryByRole('img', { name: t.posterFamilyName('Family') })).toBeNull();
  const language = screen.getByRole('combobox', { name: t.posterLanguage }) as HTMLSelectElement;
  expect(language.value).toBe('en');
  fireEvent.change(language, { target: { value: 'mr' } });
  fireEvent.click(screen.getByRole('button', { name: t.posterCreate }));
  expect(screen.getByRole('img', { name: translations.mr.posterFamilyName('Family') })).toBeTruthy();
  expect(screen.getByRole('dialog', { name: t.posterTitle })).toBeTruthy();
});

it('keeps settings and export in the toolbar with zoom inside the preview outside the artwork', () => {
  render(<PosterModal onClose={jest.fn()} />);
  const toolbar = screen.getByRole('region', { name: t.posterToolbar });
  const settings = within(toolbar).getByRole('region', { name: t.posterCustomize });
  expect(screen.getByRole('dialog', { name: t.posterTitle })).toBeTruthy();
  expect(within(toolbar).queryByText(t.posterTitle)).toBeNull();
  expect(within(settings).getByRole('group', { name: t.posterFamilyControls })).toBeTruthy();
  expect(within(settings).getByRole('group', { name: t.posterAppearance })).toBeTruthy();
  const style = within(settings).getByRole('combobox', { name: t.posterStyle }) as HTMLSelectElement;
  expect(Array.from(style.options).map(option => option.textContent)).toEqual(Object.values(t.posterThemeNames));
  const zoom = screen.getByRole('group', { name: t.posterZoomLevel });
  const image = screen.getByRole('img', { name: t.posterFamilyName('Family') });
  expect(within(toolbar).queryByRole('button', { name: t.posterFit })).toBeNull();
  expect(zoom.parentElement).toBe(image.closest('.poster-viewport'));
  expect(image.closest('.poster-scroll')?.contains(zoom)).toBe(false);
  expect(within(zoom).getByRole('button', { name: t.posterFit })).toBeTruthy();
  expect(within(toolbar).getByRole('button', { name: t.posterDownload })).toBeTruthy();
  expect(within(toolbar).queryByRole('button', { name: t.menuPrint })).toBeNull();
  expect(screen.queryByRole('complementary')).toBeNull();
  expect(style.value).toBe('autumn');
  expect(settings.querySelectorAll('legend, label, p, .poster-field > span')).toHaveLength(0);
  for (const name of [t.posterStartFrom, t.posterGenerations, t.posterStyle, t.posterNameStyle]) {
    expect(within(settings).getByRole('combobox', { name }).getAttribute('title')).toBe(name);
  }
  expect(settings.querySelectorAll('.poster-theme-preview')).toHaveLength(0);
  expect(screen.getByRole('status', { name: t.posterZoomLevel }).textContent).toBe('100%');
  expect(screen.queryByRole('button', { name: t.posterCustomize })).toBeNull();
});

it.each(['en', 'mr'] as const)('keeps poster action buttons icon-only with %s names and tooltips', lang => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
  const labels = translations[lang];
  (useLanguage as jest.Mock).mockReturnValue({ lang, t: labels });
  render(<PosterModal onClose={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: labels.posterCustomize }));
  for (const button of screen.getAllByRole('button')) {
    expect(button.textContent).toBe('');
    expect(button.querySelector('svg')).not.toBeNull();
    expect(button.getAttribute('aria-label')).toBeTruthy();
    expect(button.getAttribute('title')).toBeTruthy();
  }
  fireEvent.click(screen.getByRole('button', { name: labels.posterDone }));
  expect(screen.queryByRole('region', { name: labels.posterCustomize })).toBeNull();
});

it.each(['en', 'mr'] as const)('selects the starting person from a plain localized %s dropdown', lang => {
  const labels = translations[lang];
  (useLanguage as jest.Mock).mockReturnValue({ lang, t: labels });
  render(<PosterModal onClose={jest.fn()} />);
  const picker = screen.getByRole('combobox', { name: labels.posterStartFrom }) as HTMLSelectElement;
  expect(picker.tagName).toBe('SELECT');
  expect(picker.value).toBe('dad');
  expect(Array.from(picker.options).map(option => option.textContent)).toEqual(lang === 'en'
    ? ['Lav (Ramchandra Vithoba)', 'Ramchandra Vithoba']
    : ['रामचंद्र विठोबा', 'लव (रामचंद्र विठोबा)']);
  expect(screen.queryByRole('searchbox')).toBeNull();
  expect(document.querySelector('input[type="search"]')).toBeNull();
  fireEvent.change(picker, { target: { value: 'son' } });
  expect(picker.value).toBe('son');
  const image = screen.getByRole('img', { name: labels.posterFamilyName('Family') });
  const focusedCard = image.querySelector('[fill="url(#poster-tag-focus)"]')?.closest('.poster-card');
  expect(focusedCard?.querySelector('text')?.textContent).toBe(lang === 'en' ? 'Lav' : 'लव');
  expect(picker.disabled).toBe(false);
});

it('disables the starting-person dropdown when there are no eligible men', () => {
  context.currentTree = {
    ...data.familyTreesStyled[0],
    members: data.familyTreesStyled[0].members.filter(member => member.gender === 'female'),
    relationships: { parentChild: [], spouses: [] },
  };
  render(<PosterModal onClose={jest.fn()} />);
  const picker = screen.getByRole('combobox', { name: t.posterStartFrom }) as HTMLSelectElement;
  expect(picker.options).toHaveLength(0);
  expect(picker.disabled).toBe(true);
});

it('skips artwork rendering for zoom and toolbar changes but redraws when the style changes', () => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
  // Gradient colors are evaluated inside the SVG render, not the memoized art builder.
  const renderColors = jest.spyOn(posterArt, 'mix');
  render(<PosterModal onClose={jest.fn()} />);
  const image = screen.getByRole('img', { name: t.posterFamilyName('Family') });
  const artwork = image.innerHTML;
  renderColors.mockClear();
  fireEvent.click(screen.getByRole('button', { name: t.posterCustomize }));
  fireEvent.click(screen.getByRole('button', { name: t.posterDone }));
  fireEvent.click(screen.getByRole('button', { name: t.tooltipZoomIn }));
  fireEvent.click(screen.getByRole('button', { name: t.posterResetView }));
  fireEvent.click(screen.getByRole('button', { name: t.posterFit }));
  expect(renderColors).not.toHaveBeenCalled();
  expect(image.innerHTML).toBe(artwork);
  fireEvent.click(screen.getByRole('button', { name: t.posterCustomize }));
  fireEvent.change(screen.getByRole('combobox', { name: t.posterStyle }), { target: { value: 'spring' } });
  expect(renderColors).toHaveBeenCalled();
  expect(image.innerHTML).not.toBe(artwork);
});

it('refreshes memoized names when family data or the language changes', () => {
  const view = render(<PosterModal onClose={jest.fn()} />);
  context.currentTree = {
    ...data.familyTreesStyled[0],
    members: data.familyTreesStyled[0].members.map(member => member.id === 'son' ? { ...member, firstName: 'Updated name' } : member),
  };
  view.rerender(<PosterModal onClose={jest.fn()} />);
  const image = screen.getByRole('img', { name: t.posterFamilyName('Family') });
  expect(within(image).getByText((_content, element) => element?.tagName === 'text' && element.textContent === 'Updated name')).toBeTruthy();
  (useLanguage as jest.Mock).mockReturnValue({ lang: 'mr', t: translations.mr });
  view.rerender(<PosterModal onClose={jest.fn()} />);
  expect(image.getAttribute('aria-label')).toBe(translations.mr.posterFamilyName('Family'));
  expect(within(image).getByText((_content, element) => element?.tagName === 'text' && element.textContent === 'लव')).toBeTruthy();
  expect(within(image).queryByText('Updated name')).toBeNull();
});

it.each(['heritage', 'readable'])('keeps long names on one line at the original %s font size', style => {
  render(<PosterModal onClose={jest.fn()} />);
  fireEvent.change(screen.getByRole('combobox', { name: t.posterNameStyle }), { target: { value: style } });
  const image = screen.getByRole('img', { name: t.posterFamilyName('Family') });
  const name = within(image).getByText((_content, element) => element?.tagName === 'text' && element.textContent === 'Ramchandra Vithoba');
  expect(name.style.fontFamily).toBe(style === 'readable' ? 'Georgia, serif' : "'Poster Great Vibes', 'Brush Script MT', cursive");
  expect(name.style.fontSize).toBe(style === 'readable' ? '18px' : '23px');
  expect(within(name).queryByText((_content, element) => element?.tagName === 'tspan')).toBeNull();
  expect(name.hasAttribute('textLength')).toBe(false);
  const outline = within(image).getByText((_content, element) => element?.tagName === 'path' && element.getAttribute('fill') === 'url(#poster-tag-focus)');
  const path = outline.getAttribute('d')!;
  expect(Number(path.match(/H([-\d.]+)/)![1]) - Number(path.match(/^M([-\d.]+),/)![1]) + 3 + 18).toBeGreaterThanOrEqual(174);
});

it.each(['Dnyaneshwarsheth', 'Tarachandsheth', 'KesarBai (Vatsalabai)'])('does not split the example name %s', firstName => {
  context.currentTree = {
    ...data.familyTreesStyled[0],
    members: data.familyTreesStyled[0].members.map(member => member.id === 'dad' ? { ...member, firstName } : member),
  };
  render(<PosterModal onClose={jest.fn()} />);
  const image = screen.getByRole('img', { name: t.posterFamilyName('Family') });
  const name = within(image).getByText((_content, element) => element?.tagName === 'text' && element.textContent === firstName);
  expect(within(name).queryByText((_content, element) => element?.tagName === 'tspan')).toBeNull();
  expect(name.hasAttribute('textLength')).toBe(false);
});

it('fits an oversized grapheme without clipping it or crowding adjacent cards', () => {
  const name = 'क्ष्'.repeat(12) + 'क्षि';
  measureText.mockImplementation(value => value === name ? {
    width: 600, actualBoundingBoxLeft: 300, actualBoundingBoxRight: 300,
    actualBoundingBoxAscent: 70, actualBoundingBoxDescent: 30,
  } : { width: Array.from(value).length * 8 });
  context.currentTree = {
    ...data.familyTreesStyled[0],
    members: data.familyTreesStyled[0].members.map(member => member.id === 'dad' ? { ...member, firstName: name } : member),
  };
  render(<PosterModal onClose={jest.fn()} />);
  const image = screen.getByRole('img', { name: t.posterFamilyName('Family') });
  const outline = within(image).getByText((_content, element) => element?.tagName === 'path' && element.getAttribute('fill') === 'url(#poster-tag-focus)');
  const path = outline.getAttribute('d')!;
  const start = Number(path.match(/^M([-\d.]+),/)![1]);
  const end = Number(path.match(/H([-\d.]+)/)![1]);
  expect(end - start + 3 + 18).toBeGreaterThanOrEqual(630);
  expect(Number(image.getAttribute('viewBox')!.split(' ')[2])).toBeGreaterThan(1200);
  const label = within(image).getByText((_content, element) => element?.tagName === 'text' && element.textContent === name);
  expect(label.style.fontSize).toBe('23px');
  expect(label.hasAttribute('textLength')).toBe(false);
  const top = Number(path.match(/^M[-\d.]+,([-\d.]+)/)![1]);
  expect(Number(label.getAttribute('y')) - top).toBeGreaterThanOrEqual(81);
});

it('fits cursive overhang and tall accents even in a short name', () => {
  const name = 'Wyatt';
  measureText.mockImplementation(value => value === name ? {
    width: 50, actualBoundingBoxLeft: 60, actualBoundingBoxRight: 28,
    actualBoundingBoxAscent: 35, actualBoundingBoxDescent: 12,
  } : { width: Array.from(value).length * 8 });
  context.currentTree = {
    ...data.familyTreesStyled[0],
    members: data.familyTreesStyled[0].members.map(member => member.id === 'dad' ? { ...member, firstName: name } : member),
  };
  render(<PosterModal onClose={jest.fn()} />);
  const image = screen.getByRole('img', { name: t.posterFamilyName('Family') });
  const outline = within(image).getByText((_content, element) => element?.tagName === 'path' && element.getAttribute('fill') === 'url(#poster-tag-focus)');
  const path = outline.getAttribute('d')!;
  const start = Number(path.match(/^M([-\d.]+),/)![1]);
  const end = Number(path.match(/H([-\d.]+)/)![1]);
  expect(end - start + 3 + 18).toBeGreaterThanOrEqual(150);
  const label = within(image).getByText((_content, element) => element?.tagName === 'text' && element.textContent === name);
  const top = Number(path.match(/^M[-\d.]+,([-\d.]+)/)![1]);
  expect(Number(label.getAttribute('y')) - top).toBeGreaterThanOrEqual(46);
});

it('remeasures unchanged names when additional fonts finish loading', async () => {
  const fonts = Object.assign(document.createDocumentFragment(), { load: jest.fn().mockResolvedValue([]), ready: Promise.resolve() });
  Object.defineProperty(document, 'fonts', { configurable: true, value: fonts });
  const name = 'क्ष्'.repeat(10) + 'मि';
  let inkWidth = 50;
  measureText.mockImplementation(value => value === name ? {
    width: inkWidth, actualBoundingBoxLeft: inkWidth / 2, actualBoundingBoxRight: inkWidth / 2,
    actualBoundingBoxAscent: 23, actualBoundingBoxDescent: 6,
  } : { width: Array.from(value).length * 8 });
  context.currentTree = {
    ...data.familyTreesStyled[0],
    members: data.familyTreesStyled[0].members.map(member => member.id === 'dad' ? { ...member, firstName: name } : member),
  };
  render(<PosterModal onClose={jest.fn()} />);
  await waitFor(() => expect(measureText.mock.calls.filter(call => call[0] === name).length).toBeGreaterThan(1));
  inkWidth = 300;
  fireEvent(fonts, new Event('loadingdone'));
  const image = screen.getByRole('img', { name: t.posterFamilyName('Family') });
  const outline = within(image).getByText((_content, element) => element?.tagName === 'path' && element.getAttribute('fill') === 'url(#poster-tag-focus)');
  const path = outline.getAttribute('d')!;
  expect(Number(path.match(/H([-\d.]+)/)![1]) - Number(path.match(/^M([-\d.]+),/)![1]) + 3 + 18).toBeGreaterThanOrEqual(330);
});

it('keeps an unbreakable name on its card when canvas measurement is unavailable', () => {
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  const name = 'क्ष्'.repeat(6) + 'क्षि';
  context.currentTree = {
    ...data.familyTreesStyled[0],
    members: data.familyTreesStyled[0].members.map(member => member.id === 'dad' ? { ...member, firstName: name } : member),
  };
  render(<PosterModal onClose={jest.fn()} />);
  const image = screen.getByRole('img', { name: t.posterFamilyName('Family') });
  const outline = within(image).getByText((_content, element) => element?.tagName === 'path' && element.getAttribute('fill') === 'url(#poster-tag-focus)');
  const path = outline.getAttribute('d')!;
  expect(Number(path.match(/H([-\d.]+)/)![1]) - Number(path.match(/^M([-\d.]+),/)![1]) + 3 + 18).toBeGreaterThan(158);
  expect(within(image).getByText((_content, element) => element?.tagName === 'text' && element.textContent === name)).toBeTruthy();
});

it('localizes the poster controls and preserves Marathi names', () => {
  (useLanguage as jest.Mock).mockReturnValue({ lang: 'mr', t: translations.mr });
  render(<PosterModal onClose={jest.fn()} />);
  expect(screen.getByRole('group', { name: translations.mr.posterAppearance })).toBeTruthy();
  fireEvent.change(screen.getByRole('combobox', { name: translations.mr.posterNameStyle }), { target: { value: 'readable' } });
  const image = screen.getByRole('img', { name: translations.mr.posterFamilyName('Family') });
  const name = within(image).getByText((_content, element) => element?.tagName === 'text' && element.textContent === 'रामचंद्र विठोबा');
  expect(within(name).queryByText((_content, element) => element?.tagName === 'tspan')).toBeNull();
  expect(name.hasAttribute('textLength')).toBe(false);
});

it('leaves room between the heart and readable Marathi spouse names', () => {
  (useLanguage as jest.Mock).mockReturnValue({ lang: 'mr', t: translations.mr });
  render(<PosterModal onClose={jest.fn()} />);
  fireEvent.change(screen.getByRole('combobox', { name: translations.mr.posterNameStyle }), { target: { value: 'readable' } });
  const image = screen.getByRole('img', { name: translations.mr.posterFamilyName('Family') });
  const heart = within(image).getByText('♥');
  const spouse = within(image).getByText((_content, element) => element?.tagName === 'text' && element.textContent === 'सीता');
  expect(Number(spouse.getAttribute('y')) - Number(heart.getAttribute('y'))).toBeGreaterThanOrEqual(22);
});

it('resets the poster to 100% and makes Fit an idempotent action', () => {
  render(<PosterModal onClose={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: t.tooltipZoomIn }));
  expect(screen.getByRole('status', { name: t.posterZoomLevel }).textContent).toBe('125%');
  fireEvent.click(screen.getByRole('button', { name: t.posterResetView }));
  expect(screen.getByRole('status', { name: t.posterZoomLevel }).textContent).toBe('100%');
  const fit = screen.getByRole('button', { name: t.posterFit });
  fireEvent.click(fit);
  fireEvent.click(fit);
  expect(fit.getAttribute('aria-pressed')).toBe('true');
});

it('does not zoom in when zoom-out is requested below the nominal minimum', () => {
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const viewBox = this.classList.contains('poster-sheet') ? screen.getByRole('img', { name: t.posterFamilyName('Family') }).getAttribute('viewBox')?.split(' ').map(Number) : null;
    return { x: 0, y: 0, left: 0, top: 0, right: 500, bottom: 400, width: viewBox ? viewBox[2] * 0.05 : 500, height: viewBox ? viewBox[3] * 0.05 : 400, toJSON: () => ({}) };
  });
  render(<PosterModal onClose={jest.fn()} />);
  expect(screen.getByRole('status', { name: t.posterZoomLevel }).textContent).toBe('5%');
  expect((screen.getByRole('button', { name: t.tooltipZoomOut }) as HTMLButtonElement).disabled).toBe(true);
  const image = screen.getByRole('img', { name: t.posterFamilyName('Family') });
  fireEvent.wheel(image, { ctrlKey: true, deltaY: 100 });
  expect(screen.getByRole('button', { name: t.posterFit }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('status', { name: t.posterZoomLevel }).textContent).toBe('5%');
});

it('expands mobile settings in the top toolbar and dismisses them before closing the poster', () => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
  const close = jest.fn();
  render(<PosterModal onClose={close} />);
  expect(screen.queryByRole('combobox', { name: t.posterNameStyle })).toBeNull();
  const toolbar = screen.getByRole('region', { name: t.posterToolbar });
  const customize = within(toolbar).getByRole('button', { name: t.posterCustomize });
  expect(customize.getAttribute('aria-expanded')).toBe('false');
  customize.focus();
  fireEvent.click(customize);
  const settings = within(toolbar).getByRole('region', { name: t.posterCustomize });
  const picker = within(settings).getByRole('combobox', { name: t.posterStartFrom });
  expect(customize.getAttribute('aria-expanded')).toBe('true');
  expect(picker.matches(':focus')).toBe(true);
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  const fit = screen.getByRole('button', { name: t.posterFit });
  const reset = screen.getByRole('button', { name: t.posterResetView });
  customize.focus();
  fireEvent.keyDown(customize, { key: 'Tab', shiftKey: true });
  expect(reset.matches(':focus')).toBe(true);
  fireEvent.keyDown(reset, { key: 'Tab' });
  expect(customize.matches(':focus')).toBe(true);
  fit.focus();
  fireEvent.keyDown(fit, { key: 'Escape' });
  expect(close).not.toHaveBeenCalled();
  expect(screen.queryByRole('region', { name: t.posterCustomize })).toBeNull();
  expect(customize.matches(':focus')).toBe(true);
  fireEvent.keyDown(customize, { key: 'Escape' });
  expect(close).toHaveBeenCalledTimes(1);
});

it('keeps mobile settings after Done and adapts to desktop resizing', () => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
  render(<PosterModal onClose={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: t.posterCustomize }));
  fireEvent.change(screen.getByRole('combobox', { name: t.posterStyle }), { target: { value: 'spring' } });
  fireEvent.change(screen.getByRole('combobox', { name: t.posterNameStyle }), { target: { value: 'readable' } });
  fireEvent.click(screen.getByRole('button', { name: t.posterDone }));
  const customize = screen.getByRole('button', { name: t.posterCustomize });
  expect(customize.matches(':focus')).toBe(true);
  expect(screen.queryByRole('region', { name: t.posterCustomize })).toBeNull();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
  fireEvent(window, new Event('resize'));
  expect(screen.getByRole('region', { name: t.posterCustomize })).toBeTruthy();
  expect((screen.getByRole('combobox', { name: t.posterStyle }) as HTMLSelectElement).value).toBe('spring');
  expect((screen.getByRole('combobox', { name: t.posterNameStyle }) as HTMLSelectElement).value).toBe('readable');
});

it.each([
  { width: 768, height: 1024, screen: 'tablet' },
  { width: 1024, height: 480, screen: 'short landscape' },
])('keeps preview zoom and toolbar export available with collapsed settings on a $screen screen', ({ width, height }) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
  render(<PosterModal onClose={jest.fn()} />);
  const toolbar = screen.getByRole('region', { name: t.posterToolbar });
  const zoom = screen.getByRole('group', { name: t.posterZoomLevel });
  expect(within(zoom).getByRole('button', { name: t.posterFit })).toBeTruthy();
  expect(toolbar.contains(zoom)).toBe(false);
  expect(within(toolbar).getByRole('button', { name: t.posterDownload })).toBeTruthy();
  expect(screen.queryByRole('combobox', { name: t.posterGenerations })).toBeNull();
  fireEvent.click(within(toolbar).getByRole('button', { name: t.posterCustomize }));
  expect(within(toolbar).getByRole('combobox', { name: t.posterGenerations })).toBeTruthy();
});

it('restores focus when the browser blurs hidden settings during resizing', () => {
  render(<PosterModal onClose={jest.fn()} />);
  const picker = screen.getByRole('combobox', { name: t.posterStartFrom });
  picker.focus();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
  picker.blur();
  fireEvent(window, new Event('resize'));
  expect(screen.getByRole('button', { name: t.posterCustomize }).matches(':focus')).toBe(true);
  expect(screen.queryByRole('combobox', { name: t.posterStartFrom })).toBeNull();
  const reset = screen.getByRole('button', { name: t.posterResetView });
  reset.focus();
  fireEvent.keyDown(reset, { key: 'Tab' });
  expect(screen.getByRole('button', { name: t.posterCustomize }).matches(':focus')).toBe(true);
});

it('does not steal focus from preview zoom when settings collapse during resizing', () => {
  render(<PosterModal onClose={jest.fn()} />);
  screen.getByRole('combobox', { name: t.posterStartFrom }).focus();
  const fit = screen.getByRole('button', { name: t.posterFit });
  fit.focus();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
  fireEvent(window, new Event('resize'));
  expect(fit.matches(':focus')).toBe(true);
  expect(screen.queryByRole('region', { name: t.posterCustomize })).toBeNull();
});

it('does not steal focus from export when the layout becomes compact', () => {
  render(<PosterModal onClose={jest.fn()} />);
  const download = screen.getByRole('button', { name: t.posterDownload });
  download.focus();
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 480 });
  fireEvent(window, new Event('resize'));
  expect(download.matches(':focus')).toBe(true);
  expect(screen.queryByRole('region', { name: t.posterCustomize })).toBeNull();
});

it('selects a valid poster root when family data arrives after opening', () => {
  context.currentTree = null;
  const view = render(<PosterModal onClose={jest.fn()} />);
  expect(screen.queryByRole('dialog')).toBeNull();
  context.currentTree = data.familyTreesStyled[0];
  view.rerender(<PosterModal onClose={jest.fn()} />);
  expect((screen.getByRole('combobox', { name: t.posterStartFrom }) as HTMLSelectElement).value).toBe('dad');
  fireEvent.wheel(screen.getByRole('img', { name: t.posterFamilyName('Family') }), { ctrlKey: true, deltaY: -100 });
  expect(screen.getByRole('status', { name: t.posterZoomLevel }).textContent).toBe('122%');
});

it('measures Fit after late-arriving data even when the poster dimensions stay unchanged', () => {
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const viewBox = this.classList.contains('poster-sheet') ? screen.getByRole('img', { name: t.posterFamilyName('Family') }).getAttribute('viewBox')?.split(' ').map(Number) : null;
    return { x: 0, y: 0, left: 0, top: 0, right: 500, bottom: 400, width: viewBox ? viewBox[2] * 0.5 : 500, height: viewBox ? viewBox[3] * 0.5 : 400, toJSON: () => ({}) };
  });
  context.currentTree = null;
  const view = render(<PosterModal onClose={jest.fn()} />);
  context.currentTree = processAllFamilyData({ familyTrees: [{
    familyTreeId: 'single', familyTreeDisplayName: 'Family',
    members: [{ id: 'dad', firstName: 'Ram', lastName: 'Family', gender: 'male', birthYear: null, deathYear: null }],
    relationships: { parentChild: [], spouses: [] },
  }] }).familyTreesStyled[0];
  view.rerender(<PosterModal onClose={jest.fn()} />);
  expect(screen.getByRole('status', { name: t.posterZoomLevel }).textContent).toBe('50%');
});

it('rejects unsuccessful poster-font responses and re-enables the controls', async () => {
  Object.defineProperty(globalThis, 'fetch', { configurable: true, value: jest.fn().mockResolvedValue({ ok: false, status: 404 }) });
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const renderColors = jest.spyOn(posterArt, 'mix');
  render(<PosterModal onClose={jest.fn()} />);
  renderColors.mockClear();
  const download = screen.getByRole('button', { name: t.posterDownload });
  const nameStyle = screen.getByRole('combobox', { name: t.posterNameStyle });
  fireEvent.click(download);
  expect(nameStyle.matches(':disabled')).toBe(true);
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith(t.alertExportFailed));
  expect((download as HTMLButtonElement).disabled).toBe(false);
  expect(nameStyle.matches(':disabled')).toBe(false);
  expect(renderColors).not.toHaveBeenCalled();
});

it('exports the readable, single-line SVG as PNG without editor controls', async () => {
  Object.defineProperty(globalThis, 'fetch', { configurable: true, value: jest.fn().mockResolvedValue({ ok: true, blob: async () => new Blob(['font'], { type: 'font/woff2' }) }) });
  Object.defineProperty(Image.prototype, 'decode', { configurable: true, value: jest.fn().mockResolvedValue(undefined) });
  const objectUrl = jest.fn().mockReturnValue('blob:poster');
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: objectUrl });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: jest.fn() });
  jest.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(callback => callback(new Blob(['png'], { type: 'image/png' })));
  const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  render(<PosterModal onClose={jest.fn()} />);
  fireEvent.change(screen.getByRole('combobox', { name: t.posterNameStyle }), { target: { value: 'readable' } });
  fireEvent.click(screen.getByRole('button', { name: t.posterDownload }));
  await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
  const svg = objectUrl.mock.calls[0][0] as Blob;
  const serialized = await new Promise<string>(resolve => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsText(svg);
  });
  expect(serialized).toContain('Georgia, serif');
  expect(serialized).toContain('text-rendering: geometricPrecision');
  expect(serialized).not.toContain('<tspan');
  expect(serialized).toContain('Ramchandra Vithoba');
  expect(serialized).not.toContain('poster-toolbar');
  expect(serialized).not.toContain('poster-settings');
  expect(serialized).not.toContain('poster-zoom-controls');
  expect(serialized).not.toContain('poster-card__years');
  expect(serialized).not.toContain('poster-paper-texture');
  expect(serialized).not.toContain('poster-vignette');
  expect(toast.error).not.toHaveBeenCalled();
});

});
