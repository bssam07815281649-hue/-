import React, { useEffect, useRef } from 'react';

export interface NumberInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  type?: 'number';
}

/**
 * Clearable numeric input that lets the user erase the field completely (leaving it empty "")
 * without snapping back to "0" or a fallback default, and lets them type freshly from scratch.
 */
export const NumberInput: React.FC<NumberInputProps> = ({
  value,
  defaultValue,
  onChange,
  onFocus,
  onBlur,
  readOnly,
  ...rest
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const isFocusedRef = useRef<boolean>(false);
  const clearedByUserRef = useRef<boolean>(false);
  const lastPropValueRef = useRef<any>(value);

  const formatProp = (v: any): string => {
    if (v === undefined || v === null || v === '') return '';
    return String(v);
  };

  // Initial mount value
  const initialVal = value !== undefined ? formatProp(value) : formatProp(defaultValue);

  useEffect(() => {
    const el = inputRef.current;
    if (!el || value === undefined) return;

    if (readOnly) {
      el.value = formatProp(value);
      lastPropValueRef.current = value;
      return;
    }

    const prevProp = lastPropValueRef.current;
    lastPropValueRef.current = value;

    // Never fight the user while typing or if they explicitly erased the input to empty
    if (isFocusedRef.current) {
      return;
    }
    if (
      clearedByUserRef.current &&
      (value === prevProp || value === 0 || value === '' || value === undefined || value === null)
    ) {
      return;
    }

    if (value !== prevProp) {
      clearedByUserRef.current = false;
      el.value = formatProp(value);
    }
  }, [value, readOnly]);

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = true;
    const el = inputRef.current;
    // Clear lone "0" when focusing so typing starts fresh instead of "05"
    if (!readOnly && el && el.value === '0') {
      el.value = '';
      clearedByUserRef.current = true;
    }
    onFocus?.(e);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const isEmpty = e.target.value === '' && !e.target.validity?.badInput;
    clearedByUserRef.current = isEmpty;
    onChange?.(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = false;
    onBlur?.(e);
  };

  return (
    <input
      {...rest}
      ref={inputRef}
      type="number"
      readOnly={readOnly}
      defaultValue={initialVal}
      onFocus={handleFocus}
      onChange={handleChange}
      onBlur={handleBlur}
    />
  );
};
