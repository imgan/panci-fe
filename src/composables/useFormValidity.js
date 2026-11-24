
import { computed, ref, unref, watch } from 'vue';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isEmpty = (v, whitespace) =>
  v === null || v === undefined || (typeof v === 'string' && (whitespace ? !v.trim() : v === '')) || (Array.isArray(v) && !v.length);

const sizeOf = (v) => (typeof v === 'number' ? v : v?.length ?? 0);

// Jalankan validator custom el-form: (rule, value, callback) atau mengembalikan promise
function runValidator(rule, value, model) {
  return new Promise((resolve) => {
    try {
      const ret = rule.validator(rule, value, (err) => resolve(!err), model);
      if (ret instanceof Promise) ret.then(() => resolve(true), () => resolve(false));
      else if (ret === false || ret instanceof Error) resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function checkRule(rule, value, model) {
  const empty = isEmpty(value, rule.whitespace);
  if (rule.required && empty) return false;
  // Rule selain required hanya berlaku bila field terisi (sama seperti el-form)
  if (!empty) {
    if (rule.type === 'email' && !EMAIL_RE.test(String(value))) return false;
    if (rule.min !== undefined && sizeOf(value) < rule.min) return false;
    if (rule.max !== undefined && sizeOf(value) > rule.max) return false;
    if (rule.pattern && !new RegExp(rule.pattern).test(String(value))) return false;
  }
  if (typeof rule.validator === 'function') return runValidator(rule, value, model);
  return true;
}

async function isFormValid(model, rules) {
  for (const [key, list] of Object.entries(rules)) {
    for (const rule of [].concat(list ?? [])) {
      if (!(await checkRule(rule, model[key], model))) return false;
    }
  }
  return true;
}

/**
 * @param model reactive object model form
 * @param rules object rules el-form (boleh ref/computed/getter)
 */
export function useFormValidity(model, rules) {
  const valid = ref(false);
  let seq = 0;

  const getRules = () => (typeof rules === 'function' ? rules() : unref(rules)) ?? {};

  watch(
    [() => model, getRules],
    async () => {
      const id = ++seq;
      const ok = await isFormValid(model, getRules());
      if (id === seq) valid.value = ok; // abaikan hasil validasi lama yang selesai belakangan
    },
    { deep: true, immediate: true },
  );

  return { invalid: computed(() => !valid.value) };
}
