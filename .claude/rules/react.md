---
paths:
  - "**/*.{tsx,ts}"
---

# React Rules

---

## Rule 1: No Direct `useEffect` (CRITICAL)

**Action: Auto-fix** — Replace direct `useEffect` calls with the appropriate pattern below. Never write a raw `useEffect` in component or hook code.

Direct `useEffect` is banned. It is the most common source of race conditions, infinite loops, and hard-to-trace bugs. Every use case has a better primitive.

The only places `useEffect` may appear are inside the named utility hooks under `src/hooks/`:
- `useMountEffect` — run once on mount (see Rule 5)
- `useUpdateEffect` — run on mount and on dep change (see Rule 5)
- `useLatestRef` — keep a ref synced with the latest prop/state value (see Rule 8)

**Smell tests — if any of these are true, you are about to misuse `useEffect`:**

- You are writing `useEffect(() => setX(deriveFromY(y)), [y])`
- Your effect does `fetch(...)` then `setState(...)`
- State is used as a flag so an effect can fire the real action
- The effect's only job is to reset state when an ID/prop changes

---

## Rule 2: Derive State Inline — Never Sync It

**Action: Auto-fix** — Replace `useEffect`-based state sync with inline derivation.

If a value can be computed from existing state or props, compute it during render. Never store derived data in separate state and sync it via an effect — this adds an extra render cycle and creates loop hazards.

```tsx
// ❌ BAD: Two render cycles — first stale, then filtered
const [products, setProducts] = useState<Product[]>([]);
const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);

useEffect(() => {
  setFilteredProducts(products.filter((p) => p.inStock));
}, [products]);

// ✅ GOOD: Compute inline in one render
const [products, setProducts] = useState<Product[]>([]);
const filteredProducts = products.filter((p) => p.inStock);
```

```tsx
// ❌ BAD: Effect chain with loop hazard
const [tax, setTax] = useState(0);
const [total, setTotal] = useState(0);

useEffect(() => { setTax(subtotal * 0.1); }, [subtotal]);
useEffect(() => { setTotal(subtotal + tax); }, [subtotal, tax]);

// ✅ GOOD: No effects required
const tax = subtotal * 0.1;
const total = subtotal + tax;
```

---

## Rule 3: Use Event Handlers for User-Triggered Actions

**Action: Auto-fix** — Move side effects from `useEffect` into the event handler that triggers them.

If something happens because a user clicked, typed, or submitted, do the work in the handler. Never set a flag in state and relay it through an effect.

```tsx
// ❌ BAD: Effect as an action relay
const [liked, setLiked] = useState(false);

useEffect(() => {
  if (liked) {
    postLike();
    setLiked(false);
  }
}, [liked]);

return <button onClick={() => setLiked(true)}>Like</button>;

// ✅ GOOD: Direct event-driven action
return <button onClick={() => postLike()}>Like</button>;
```

---

## Rule 4: Use Data-Fetching Hooks — Not `useEffect` + `fetch`

**Action: Flag** — Report `useEffect` calls that contain `fetch`, `supabase.from`, or service calls followed by `setState`.

Effect-based fetching creates race conditions when the dependency changes before the previous request completes. Use a dedicated data-fetching hook or abstract the fetch + loading + error state into a custom hook that manages cleanup internally.

```tsx
// ❌ BAD: Race condition risk — no cancellation
useEffect(() => {
  fetchProduct(productId).then(setProduct);
}, [productId]);

// ✅ GOOD: Custom hook with proper cleanup/abort
const { data: product, loading } = useProduct(productId);
```

When a data-fetching library (React Query, SWR) is not in use, encapsulate the fetch in a custom hook that handles an `AbortController` or a stale-closure guard. The raw `useEffect` + `fetch` + `setState` pattern must never appear in component code.

---

## Rule 5: `useMountEffect` / `useUpdateEffect` for External Sync

**Action: Auto-fix** — Replace raw `useEffect` with `useMountEffect` (empty deps) or `useUpdateEffect` (with deps).

For the rare case where you genuinely need to run side-effecting code tied to the React lifecycle (DOM integration, third-party widget init/update, browser API subscription), use one of the named utility hooks. This makes intent explicit and keeps the `useEffect` ban enforceable via lint/search.

```tsx
// The only places useEffect is allowed:
const useMountEffect = (effect: () => void | (() => void)): void => {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(effect, []);
};

const useUpdateEffect = <T extends readonly unknown[]>(effect: () => void | (() => void), deps: T): void => {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(effect, deps);
};
```

```tsx
// ❌ BAD: Raw useEffect
useEffect(() => { inputRef.current?.focus(); }, []);
useEffect(() => { map.setStyle(buildStyle(source)); }, [source]);

// ✅ GOOD: Named hooks
useMountEffect(() => { inputRef.current?.focus(); });
useUpdateEffect(() => { map.setStyle(buildStyle(source)); }, [source]);
```

**Valid uses of `useMountEffect`** (run once on mount):

- DOM integration (focus, scroll position, resize observers)
- Third-party widget lifecycle (map init, chart init)
- Browser API subscriptions (event listeners, intersection observers)
- One-time data fetch on page load (when wrapped in a custom hook)

**Valid uses of `useUpdateEffect`** (run on each dep change):

- Imperative third-party widget updates that have no inline-derivation or `key`-remount alternative (e.g. `map.setStyle()` when the `source` prop changes)
- Re-syncing an external store when a non-reactive dependency changes

Before reaching for `useUpdateEffect`, check Rules 2 (derive inline), 3 (event handler), and 6 (`key` remount) — those primitives cover most cases.

---

## Rule 6: Reset with `key`, Not Dependency Choreography

**Action: Auto-fix** — Replace effects that reset state on ID/prop change with the `key` remount pattern.

If a component needs to "start fresh" when an identifier changes, use React's `key` prop to force a clean remount instead of writing an effect that manually resets state.

```tsx
// ❌ BAD: Effect resets state when videoId changes
const VideoPlayer = ({ videoId }: VideoPlayerProps) => {
  useMountEffect(() => {
    loadVideo(videoId);
  });

  useEffect(() => {
    loadVideo(videoId);
  }, [videoId]);
};

// ✅ GOOD: key forces clean remount — component always sees fresh props
const VideoPlayer = ({ videoId }: VideoPlayerProps) => {
  useMountEffect(() => {
    loadVideo(videoId);
  });
};

// Parent:
<VideoPlayer key={videoId} videoId={videoId} />
```

**Smell test:**

- The effect's only job is to reset local state when an ID or prop changes
- You want the component to behave like a brand-new instance for each entity

---

## Rule 7: Conditional Mounting Over Guard Clauses in Effects

**Action: Flag** — Report effects that contain early-return guards based on props or state.

Instead of guarding inside an effect (`if (!ready) return`), move the precondition to the parent and mount the child only when ready. Children can then assume preconditions are met, leading to simpler components.

```tsx
// ❌ BAD: Guard inside effect
const VideoPlayer = ({ isLoading }: { isLoading: boolean }) => {
  useEffect(() => {
    if (!isLoading) playVideo();
  }, [isLoading]);
};

// ✅ GOOD: Mount only when preconditions are met
const VideoPlayerWrapper = ({ isLoading }: { isLoading: boolean }) => {
  if (isLoading) return <LoadingScreen />;
  return <VideoPlayer />;
};

const VideoPlayer = () => {
  useMountEffect(() => playVideo());
};
```

---

## Rule 8: Stale-Closure-Safe Callbacks — `useEffectEvent` or `useLatestRef`

**Action: Flag** — Report manual `ref.current = prop` writes during render. Choose `useEffectEvent` or `useLatestRef` based on where the callback is invoked.

When a callback prop must be readable from inside a long-lived handler (e.g. a once-registered event subscription) without re-registering on every prop change, you have two correct primitives. **Never** sync the prop into a ref by writing `ref.current = prop` during render — `react-hooks/refs` flags this, and it can cause subtle update bugs.

### `useEffectEvent` (React 19.2+) — preferred when callable from an Effect

`useEffectEvent` returns a stable function that always reads the latest props and state. It is the React-native solution for the stale-closure problem.

```tsx
// ✅ Inside an effect, call the event handler
const onConnected = useEffectEvent(() => logEvent({ userId, room }));

useMountEffect(() => {
  const conn = createConnection(serverUrl);
  conn.on('connected', () => onConnected());
  conn.connect();
  return () => conn.disconnect();
});
```

**Critical limitation:** `useEffectEvent` functions may **only** be called from inside Effects (`useMountEffect` / `useUpdateEffect`) or from other `useEffectEvent` functions in the same component. They cannot be passed as props, stored in refs, or handed to a third-party library as a callback. The lint rule enforces this.

### `useLatestRef` — for callbacks invoked outside Effects

When a third-party library holds the callback and invokes it from its own internals (e.g. `maplibreMap.on('click', handler)`, a global event listener stored on `window`, a class instance retaining a callback), `useEffectEvent` cannot be used — its lint rule will reject the call site. Use `useLatestRef` instead: it keeps `ref.current` synced with the latest value via `useUpdateEffect` (after commit, not during render), so the long-lived handler can read `ref.current` safely.

```tsx
// hooks/useLatestRef.ts (the only sanctioned ref-sync hook)
const useLatestRef = <T>(value: T): { current: T } => {
  const ref = useRef(value);
  useUpdateEffect(() => { ref.current = value; }, [value]);
  return ref;
};
```

```tsx
// ✅ GOOD: third-party callback site reads ref.current
const onMapClickRef = useLatestRef(onMapClick);

useMountEffect(() => {
  map.on('click', (e) => onMapClickRef.current?.(e.lngLat));
});

// ❌ BAD: render-time ref write — flagged by react-hooks/refs
const onMapClickRef = useRef(onMapClick);
onMapClickRef.current = onMapClick;
```

### Decision table

| Where is the callback invoked from? | Use |
| --- | --- |
| Inside `useMountEffect` / `useUpdateEffect` body | `useEffectEvent` |
| Inside another `useEffectEvent` | `useEffectEvent` |
| Inside a callback registered with a third-party library or DOM API | `useLatestRef` |
| Passed as a prop to a child component | Pass the prop directly — neither is needed |
