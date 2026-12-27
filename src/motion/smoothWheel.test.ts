import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  SMOOTH_WHEEL_MS,
  SMOOTH_WHEEL_SCRIPT,
  WHEEL_GESTURE_MS,
} from "./smoothWheel";

const PAGE_END = 4000;
const media = { matches: false };
let clock = 10_000;
let top = 0;
let frames: (() => void)[] = [];

/** Avanza `ms` pintando un fotograma cada 20 ms. */
function pass(ms: number): void {
  for (let gone = 0; gone < ms; gone += 20) {
    clock += 20;
    const due = frames;
    frames = [];
    due.forEach((frame) => frame());
  }
}

function turn(
  init: WheelEventInit = {},
  target: Element = document.body,
): WheelEvent {
  const event = new WheelEvent("wheel", {
    deltaY: 100,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

/** Caja de 100 px con 300 px de contenido. */
function scrollBox(style: string): HTMLElement {
  const box = document.createElement("div");
  box.style.cssText = style;
  Object.defineProperties(box, {
    scrollHeight: { value: 300 },
    clientHeight: { value: 100 },
  });
  document.body.append(box);
  return box;
}

describe("SMOOTH_WHEEL_SCRIPT", () => {
  beforeAll(() => {
    vi.stubGlobal("performance", { now: () => clock });
    vi.stubGlobal("matchMedia", () => media);
    vi.stubGlobal("requestAnimationFrame", (frame: () => void) =>
      frames.push(frame),
    );
    vi.stubGlobal("cancelAnimationFrame", () => {
      frames = [];
    });
    vi.stubGlobal("scrollTo", (options: ScrollToOptions) => {
      expect(options.behavior).toBe("instant");
      top = options.top ?? 0;
    });
    Object.defineProperty(window, "scrollY", {
      get: () => top,
      configurable: true,
    });
    Object.defineProperty(document.documentElement, "scrollHeight", {
      value: PAGE_END + window.innerHeight,
      configurable: true,
    });
    // Se ejecuta el TEXTO, como en el navegador: si el cuerpo usara algo de
    // fuera, reventaría aquí.
    new Function(SMOOTH_WHEEL_SCRIPT)();
  });

  beforeEach(() => {
    top = 0;
    clock += WHEEL_GESTURE_MS + 1;
  });

  afterEach(() => {
    media.matches = false;
    window.dispatchEvent(new Event("popstate"));
    document.body.replaceChildren();
  });

  afterAll(() => {
    Reflect.deleteProperty(window, "scrollY");
    Reflect.deleteProperty(document.documentElement, "scrollHeight");
    vi.unstubAllGlobals();
  });

  it("desliza la página hasta donde el navegador habría saltado", () => {
    expect(turn().defaultPrevented).toBe(true);
    expect(top).toBe(0);
    pass(120);
    expect(top).toBeCloseTo(50, 0);
    pass(SMOOTH_WHEEL_MS);
    expect(top).toBe(100);
    expect(frames).toHaveLength(0);
  });

  it("apaga el scroll anchoring solo mientras desliza", () => {
    const anchoring = (): string =>
      document.documentElement.style.getPropertyValue("overflow-anchor");
    turn();
    expect(anchoring()).toBe("none");
    pass(SMOOTH_WHEEL_MS + 20);
    expect(anchoring()).toBe("");
    turn();
    window.dispatchEvent(new Event("keydown"));
    expect(anchoring()).toBe("");
  });

  it("suma los giros, también los de vuelta, y para en el final", () => {
    turn();
    pass(60);
    turn();
    turn({ deltaY: -50 });
    pass(SMOOTH_WHEEL_MS + 20);
    expect(top).toBe(150);

    turn({ deltaY: 9000 });
    pass(SMOOTH_WHEEL_MS + 20);
    expect(top).toBe(PAGE_END);
    expect(turn().defaultPrevented).toBe(false);
  });

  it.each<[string, WheelEventInit]>([
    ["el zoom", { ctrlKey: true }],
    ["Mayús", { shiftKey: true }],
    ["Alt", { altKey: true }],
    ["Meta", { metaKey: true }],
    ["un gesto lateral", { deltaX: 200 }],
    ["un giro no cancelable", { cancelable: false }],
  ])("deja %s al navegador", (_caso, init) => {
    expect(turn(init).defaultPrevented).toBe(false);
    expect(frames).toHaveLength(0);
  });

  it("deja la rueda al navegador con prefers-reduced-motion", () => {
    media.matches = true;
    expect(turn().defaultPrevented).toBe(false);
  });

  it("respeta la rueda que ya canceló la hoja de navegación", () => {
    const block = (event: Event): void => event.preventDefault();
    document.addEventListener("wheel", block, { passive: false });
    turn();
    document.removeEventListener("wheel", block);
    expect(frames).toHaveLength(0);
  });

  it("una caja con scroll conserva el gesto al llegar a su final", () => {
    const box = scrollBox("overflow-y: auto");
    expect(turn({}, box).defaultPrevented).toBe(false);
    box.scrollTop = 200;
    clock += WHEEL_GESTURE_MS - 1;
    expect(turn({}, box).defaultPrevented).toBe(false);
    clock += WHEEL_GESTURE_MS + 1;
    expect(turn({}, box).defaultPrevented).toBe(true);
  });

  it("una caja que contiene su scroll nunca mueve la página", () => {
    const box = scrollBox("overflow-y: auto; overscroll-behavior-y: contain;");
    box.scrollTop = 200;
    expect(turn({}, box).defaultPrevented).toBe(false);
  });

  it.each(["keydown", "pointerdown", "touchstart", "popstate"])(
    "se detiene con %s",
    (type) => {
      turn();
      pass(60);
      const at = top;
      expect(at).toBeGreaterThan(0);
      window.dispatchEvent(new Event(type));
      pass(200);
      expect(top).toBe(at);
    },
  );

  it("cede ante un scroll que no es suyo", () => {
    turn();
    pass(60);
    top = 2000;
    pass(200);
    expect(top).toBe(2000);
  });
});
