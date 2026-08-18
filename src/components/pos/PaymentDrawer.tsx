import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  CreditCard,
  Banknote,
  Utensils,
  HelpCircle,
  CheckCircle2,
  AlertTriangle,
  Receipt,
  Check,
  Loader2,
  Clock,
  Sparkles,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import ConfirmDialog from '../common/ConfirmDialog';
import {
  orderService,
  PaymentType,
  type OrderDto,
  getOrderPaidAmount,
  getOrderRemainingAmount,
  getOrderTotalTip,
  getOrderClosureEligibility,
} from '../../api/services';

interface PaymentDrawerProps {
  isOpen: boolean;
  order: OrderDto | null;
  onClose: () => void;
  onPaymentAdded?: (updatedOrder: OrderDto) => void;
  onOrderClosed?: (closedOrder: OrderDto) => void;
}

export const PaymentDrawer: React.FC<PaymentDrawerProps> = ({
  isOpen,
  order,
  onClose,
  onPaymentAdded,
  onOrderClosed,
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  // Local Action States
  const [paymentType, setPaymentType] = useState<PaymentType>(PaymentType.CreditCard);
  const [amountInput, setAmountInput] = useState<string>('');
  const [tipType, setTipType] = useState<'none' | '5' | '10' | '15' | 'custom'>('none');
  const [customTipInput, setCustomTipInput] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [discountInput, setDiscountInput] = useState<string>('');
  const [isDiscountConfirmOpen, setIsDiscountConfirmOpen] = useState(false);

  // Financial & Eligibility Computations
  const totalAmount = order ? order.totalAmount : 0;
  const paidAmount = order ? getOrderPaidAmount(order) : 0;
  const remainingAmount = order ? getOrderRemainingAmount(order) : 0;
  const totalTip = order ? getOrderTotalTip(order) : 0;
  const campaignDiscountAmount = order?.lines.reduce((sum, line) => sum + (line.campaignId ? line.discountAmount ?? 0 : 0), 0) ?? 0;
  const manualDiscountAmount = order?.lines.reduce((sum, line) => sum + (!line.campaignId ? line.discountAmount ?? 0 : 0), 0) ?? 0;
  const grossAmount = order?.lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0) ?? 0;
  const modifierAmount = order?.lines.reduce((sum, line) => sum + (line.modifierChargeAmount ?? 0) * line.quantity, 0) ?? 0;
  const taxAmount = order?.totalTaxAmount ?? 0;
  const canManageManualDiscount = Boolean(order) && isGranted('Order.Orders.ApplyDiscount');
  const hasStartedPayment = (order?.payments.length ?? 0) > 0;
  const canApplyManualDiscount = canManageManualDiscount && !hasStartedPayment && remainingAmount > 0;
  const eligibility = order
    ? getOrderClosureEligibility(order)
    : { isEligible: false, remainingAmount: 0, hasUnpaidBalance: true, hasNonTerminalLines: false, pendingLinesCount: 0 };

  // Set initial amount input when remaining balance changes
  useEffect(() => {
    if (order && remainingAmount > 0) {
      setAmountInput(remainingAmount.toFixed(2));
      setErrorMessage(null);
    } else {
      setAmountInput('0.00');
    }
  }, [order?.id, remainingAmount]);

  // Current parsed values
  const parsedAmount = useMemo(() => {
    const num = parseFloat(amountInput.replace(',', '.'));
    return isNaN(num) ? 0 : num;
  }, [amountInput]);

  const parsedTip = useMemo(() => {
    if (tipType === 'none') return 0;
    if (tipType === '5') return Number((parsedAmount * 0.05).toFixed(2));
    if (tipType === '10') return Number((parsedAmount * 0.1).toFixed(2));
    if (tipType === '15') return Number((parsedAmount * 0.15).toFixed(2));
    if (tipType === 'custom') {
      const num = parseFloat(customTipInput.replace(',', '.'));
      return isNaN(num) ? 0 : Math.max(0, num);
    }
    return 0;
  }, [tipType, parsedAmount, customTipInput]);

  // Validation
  const isAmountOverRemaining = parsedAmount > remainingAmount + 0.001;
  const isAmountValid = parsedAmount > 0 && !isAmountOverRemaining;

  const showToast = (msg: string, isError = false) => {
    if (isError) {
      setErrorMessage(msg);
      setTimeout(() => setErrorMessage(null), 4000);
    } else {
      setSuccessMessage(msg);
      setTimeout(() => setSuccessMessage(null), 3000);
    }
  };

  // Quick Amount Handlers
  const handleSetFullRemaining = () => {
    setAmountInput(remainingAmount.toFixed(2));
    setErrorMessage(null);
  };

  const handleSplitAmount = (divisor: number) => {
    if (remainingAmount <= 0) return;
    const splitVal = Number((remainingAmount / divisor).toFixed(2));
    setAmountInput(splitVal.toFixed(2));
    setErrorMessage(null);
  };

  const handleSetBanknote = (note: number) => {
    if (remainingAmount <= 0) return;
    const val = Math.min(note, remainingAmount);
    setAmountInput(val.toFixed(2));
    setErrorMessage(null);
  };

  // 1. Submit Payment Action
  const handleAddPayment = async () => {
    if (!order || isSubmitting) return;

    if (parsedAmount <= 0) {
      showToast(l('EnterValidAmount', 'Lütfen geçerli bir ödeme tutarı giriniz.'), true);
      return;
    }

    if (isAmountOverRemaining) {
      showToast(l('PaymentAmountExceedsRemaining', 'Ödeme tutarı kalan bakiyeyi aşamaz.'), true);
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const updatedOrder = await orderService.addPayment(order.id, {
        paymentType,
        amount: parsedAmount,
        tip: parsedTip > 0 ? parsedTip : undefined,
      });

      showToast(l('PaymentAddedSuccess', 'Ödeme başarıyla kaydedildi.'));
      setTipType('none');
      setCustomTipInput('');

      if (onPaymentAdded) {
        onPaymentAdded(updatedOrder);
      }
    } catch (err: any) {
      showToast(err?.message || l('PaymentFailed', 'Ödeme işlemi gerçekleştirilemedi.'), true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApplyDiscount = async () => {
    if (!order || isSubmitting) return;
    const amount = Number(discountInput.replace(',', '.'));
    if (!Number.isFinite(amount) || amount < 0 || amount > totalAmount) {
      showToast(l('DiscountAmountInvalid', 'İndirim tutarı 0 ile sipariş toplamı arasında olmalıdır.'), true);
      return;
    }

    setIsSubmitting(true);
    try {
      const updatedOrder = await orderService.applyDiscount(order.id, { amount });
      setDiscountInput('');
      onPaymentAdded?.(updatedOrder);
      showToast(l('DiscountAppliedSuccess', 'Manuel indirim backend tarafından satırlara dağıtıldı.'));
    } catch (err: any) {
      showToast(err?.message || l('DiscountApplyFailed', 'İndirim uygulanamadı.'), true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestDiscount = () => {
    const amount = Number(discountInput.replace(',', '.'));
    if (!Number.isFinite(amount) || amount < 0 || amount > totalAmount) {
      showToast(l('DiscountAmountInvalid', 'İndirim tutarı 0 ile sipariş toplamı arasında olmalıdır.'), true);
      return;
    }
    setIsDiscountConfirmOpen(true);
  };

  // 2. Close Order Action
  const handleCloseOrder = async () => {
    if (!order || isSubmitting) return;

    if (!eligibility.isEligible) {
      if (eligibility.hasUnpaidBalance) {
        showToast(
          l('CannotCloseOrderUnpaid', `Siparişi kapatmak için kalan ${remainingAmount.toFixed(2)} ₺ tutarın tahsil edilmesi gerekir.`),
          true
        );
      } else if (eligibility.hasNonTerminalLines) {
        showToast(
          l(
            'CannotCloseOrderNonTerminalLines',
            `Siparişi kapatmak için bekleyen ${eligibility.pendingLinesCount} satırın teslim edilmesi veya iptal/zayi/ikram yapılması gerekir.`
          ),
          true
        );
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const closedOrder = await orderService.close(order.id);
      showToast(l('OrderCloseSuccess', 'Sipariş başarıyla kapatıldı.'));
      if (onOrderClosed) {
        onOrderClosed(closedOrder);
      }
      setTimeout(() => {
        onClose();
      }, 600);
    } catch (err: any) {
      showToast(err?.message || l('OrderCloseFailed', 'Sipariş kapatılamadı.'), true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getPaymentTypeIcon = (type: PaymentType) => {
    switch (type) {
      case PaymentType.Cash:
        return <Banknote size={16} />;
      case PaymentType.CreditCard:
        return <CreditCard size={16} />;
      case PaymentType.MealCard:
        return <Utensils size={16} />;
      default:
        return <HelpCircle size={16} />;
    }
  };

  const getPaymentTypeName = (type: PaymentType) => {
    switch (type) {
      case PaymentType.Cash:
        return l('Cash', 'Nakit');
      case PaymentType.CreditCard:
        return l('CreditCard', 'Kredi Kartı');
      case PaymentType.MealCard:
        return l('MealCard', 'Yemek Kartı');
      default:
        return l('Other', 'Diğer');
    }
  };

  if (!isOpen || !order) return null;

  return (
    <div
      className="modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.6)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        justifyContent: 'flex-end',
        zIndex: 9999,
        transition: 'opacity 0.2s ease',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        style={{
          width: '460px',
          maxWidth: '95vw',
          height: '100%',
          backgroundColor: '#ffffff',
          boxShadow: '-4px 0 25px rgba(0, 0, 0, 0.15)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          animation: 'slideLeft 0.25s ease-out',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── HEADER ── */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#f8fafc',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                backgroundColor: '#ecfdf5',
                border: '1px solid #a7f3d0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#059669',
              }}
            >
              <Receipt size={20} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
                {l('PaymentDrawerTitle', 'Ödeme & Tahsilat')}
              </h2>
              <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.1rem' }}>
                {order.orderNumber} • {order.tableNumber ? `Masa ${order.tableNumber}` : 'Paket / Gel-Al'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label={l('Close', 'Kapat')}
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              backgroundColor: '#ffffff',
              color: '#64748b',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* ── TOAST NOTIFICATIONS ── */}
        {errorMessage && (
          <div
            style={{
              margin: '0.75rem 1.25rem 0',
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              backgroundColor: '#fee2e2',
              border: '1px solid #fca5a5',
              color: '#991b1b',
              fontSize: '0.8rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <AlertTriangle size={16} />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div
            style={{
              margin: '0.75rem 1.25rem 0',
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              backgroundColor: '#ecfdf5',
              border: '1px solid #a7f3d0',
              color: '#047857',
              fontSize: '0.8rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <CheckCircle2 size={16} />
            <span>{successMessage}</span>
          </div>
        )}

        {/* ── BODY SCROLLABLE ── */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* 1. FİNANSAL ÖZET KARTI */}
          <div
            style={{
              backgroundColor: '#f8fafc',
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              padding: '1rem 1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#64748b' }}>
              <span>{l('GrossAmount', 'Brüt Toplam')}</span>
              <strong style={{ color: '#0f172a' }}>{grossAmount.toFixed(2)} ₺</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#64748b' }}>
              <span>{l('ModifierCharge', 'Modifier farkı')}</span>
              <strong style={{ color: '#0f172a' }}>{modifierAmount.toFixed(2)} ₺</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#64748b' }}>
              <span>{l('CampaignDiscount', 'Otomatik kampanya')}</span>
              <strong style={{ color: '#047857' }}>-{campaignDiscountAmount.toFixed(2)} ₺</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#64748b' }}>
              <span>{l('ManualDiscount', 'Manuel indirim')}</span>
              <strong style={{ color: '#047857' }}>-{manualDiscountAmount.toFixed(2)} ₺</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#64748b' }}>
              <span>{l('Tax', 'KDV')}</span>
              <strong style={{ color: '#0f172a' }}>{taxAmount.toFixed(2)} ₺</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', color: '#0f172a' }}>
              <span>{l('TotalAmount', 'Ödenecek Net Tutar')}</span>
              <strong>{totalAmount.toFixed(2)} ₺</strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#047857' }}>
              <span>{l('PaidAmount', 'Tahsil Edilen')}</span>
              <strong>{paidAmount.toFixed(2)} ₺</strong>
            </div>

            {totalTip > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#7c3aed' }}>
                <span>{l('TotalTipCollected', 'Toplam Bahşiş')}</span>
                <strong>+{totalTip.toFixed(2)} ₺</strong>
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '1.25rem',
                fontWeight: 800,
                color: remainingAmount <= 0.01 ? '#059669' : '#ea580c',
                paddingTop: '0.65rem',
                borderTop: '1.5px dashed #cbd5e1',
                marginTop: '0.2rem',
              }}
            >
              <span>{l('RemainingBalance', 'Kalan Tutar')}</span>
              <span>{remainingAmount.toFixed(2)} ₺</span>
            </div>
          </div>

          {canManageManualDiscount && (
            <div style={{ border: '1px solid #bfdbfe', backgroundColor: '#eff6ff', borderRadius: '12px', padding: '0.9rem' }}>
              <label style={{ display: 'block', marginBottom: '0.4rem', color: '#1e3a8a', fontSize: '0.82rem', fontWeight: 800 }}>
                {l('ApplyDiscount', 'Manuel Sipariş İndirimi')}
              </label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  type="number"
                  min="0"
                  max={totalAmount}
                  step="0.01"
                  value={discountInput}
                  onChange={(event) => setDiscountInput(event.target.value)}
                  disabled={!canApplyManualDiscount || isSubmitting}
                  data-testid="manual-discount-input"
                  className="form-input"
                  placeholder="0,00"
                  style={{ minHeight: '40px', flex: 1 }}
                />
                <button type="button" onClick={handleRequestDiscount} disabled={!canApplyManualDiscount || isSubmitting} data-testid="apply-discount-btn" className="btn btn-primary">
                  {l('Apply', 'Uygula')}
                </button>
              </div>
              <p style={{ margin: '0.45rem 0 0', color: hasStartedPayment ? '#b45309' : '#475569', fontSize: '0.72rem' }}>
                {hasStartedPayment
                  ? l('DiscountLockedAfterPayment', 'Ödeme başladığı için manuel indirim değiştirilemez.')
                  : l('DiscountBeforePaymentOnly', 'İndirim yalnız ilk ödeme alınmadan önce uygulanabilir.')}
              </p>
            </div>
          )}

          {/* 2. ÖDEME TÜRÜ SEÇİMİ */}
          {remainingAmount > 0.01 && (
            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.4rem' }}>
                {l('PaymentType', 'Ödeme Türü')}
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem' }}>
                {[
                  { type: PaymentType.CreditCard, label: l('CreditCard', 'Kredi Kartı'), icon: CreditCard, color: '#0284c7' },
                  { type: PaymentType.Cash, label: l('Cash', 'Nakit'), icon: Banknote, color: '#059669' },
                  { type: PaymentType.MealCard, label: l('MealCard', 'Yemek Kartı'), icon: Utensils, color: '#ea580c' },
                  { type: PaymentType.Other, label: l('Other', 'Diğer'), icon: HelpCircle, color: '#64748b' },
                ].map((item) => {
                  const isSelected = paymentType === item.type;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => setPaymentType(item.type)}
                      data-testid={`payment-type-btn-${item.type}`}
                      style={{
                        minHeight: '46px',
                        borderRadius: '10px',
                        border: isSelected ? `2px solid ${item.color}` : '1px solid #e2e8f0',
                        backgroundColor: isSelected ? '#ffffff' : '#f8fafc',
                        color: isSelected ? item.color : '#475569',
                        fontWeight: isSelected ? 800 : 600,
                        fontSize: '0.82rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.4rem',
                        cursor: 'pointer',
                        boxShadow: isSelected ? `0 2px 6px rgba(0,0,0,0.06)` : 'none',
                      }}
                    >
                      <Icon size={16} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. ÖDEME TUTARI VE HIZLI SEÇİCİLER */}
          {remainingAmount > 0.01 && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569' }}>
                  {l('PaymentAmount', 'Tahsil Edilecek Tutar (₺)')}
                </label>
                <button
                  type="button"
                  onClick={handleSetFullRemaining}
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    color: '#059669',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  {l('ExactAmount', 'Kalanın Tamamı')} ({remainingAmount.toFixed(2)} ₺)
                </button>
              </div>

              {/* Tutar Girişi */}
              <div style={{ position: 'relative' }}>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={remainingAmount}
                  className="form-input"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setErrorMessage(null);
                  }}
                  data-testid="payment-amount-input"
                  style={{
                    minHeight: '46px',
                    width: '100%',
                    borderRadius: '10px',
                    fontSize: '1.2rem',
                    fontWeight: 800,
                    color: isAmountOverRemaining ? '#dc2626' : '#0f172a',
                    borderColor: isAmountOverRemaining ? '#fca5a5' : '#cbd5e1',
                    paddingRight: '40px',
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    right: '14px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    fontWeight: 800,
                    color: '#94a3b8',
                    fontSize: '1.1rem',
                  }}
                >
                  ₺
                </span>
              </div>

              {isAmountOverRemaining && (
                <div style={{ fontSize: '0.75rem', color: '#dc2626', fontWeight: 600, marginTop: '0.3rem' }}>
                  {l('PaymentAmountExceedsRemaining', 'Ödeme tutarı kalan bakiyeyi aşamaz.')}
                </div>
              )}

              {/* Hızlı Parçalı Bölme Butonları (1/2, 1/3, 1/4) */}
              <div style={{ marginTop: '0.65rem' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '0.3rem' }}>
                  {l('QuickSplit', 'Hızlı Böl (Parçalı)')}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.35rem' }}>
                  <button
                    type="button"
                    onClick={handleSetFullRemaining}
                    style={{
                      padding: '0.35rem 0.45rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: '#0f172a',
                      cursor: 'pointer',
                    }}
                  >
                    1/1 (Tam)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSplitAmount(2)}
                    style={{
                      padding: '0.35rem 0.45rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: '#0f172a',
                      cursor: 'pointer',
                    }}
                  >
                    1/2
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSplitAmount(3)}
                    style={{
                      padding: '0.35rem 0.45rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: '#0f172a',
                      cursor: 'pointer',
                    }}
                  >
                    1/3
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSplitAmount(4)}
                    style={{
                      padding: '0.35rem 0.45rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: '#0f172a',
                      cursor: 'pointer',
                    }}
                  >
                    1/4
                  </button>
                </div>
              </div>

              {/* Hızlı Banknot Butonları */}
              <div style={{ marginTop: '0.5rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.35rem' }}>
                  {[50, 100, 200, 500].map((note) => (
                    <button
                      key={note}
                      type="button"
                      onClick={() => handleSetBanknote(note)}
                      style={{
                        padding: '0.35rem 0.45rem',
                        borderRadius: '6px',
                        border: '1px solid #e2e8f0',
                        backgroundColor: '#f8fafc',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: '#475569',
                        cursor: 'pointer',
                      }}
                    >
                      +{note} ₺
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 4. BAHŞİŞ (TIP) ALANI */}
          {remainingAmount > 0.01 && (
            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.35rem' }}>
                <Sparkles size={14} color="#7c3aed" />
                <span>{l('Tip', 'Bahşiş (İsteğe Bağlı)')}</span>
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.35rem', marginBottom: '0.5rem' }}>
                {[
                  { key: 'none', label: l('NoTip', 'Yok') },
                  { key: '5', label: '%5' },
                  { key: '10', label: '%10' },
                  { key: '15', label: '%15' },
                  { key: 'custom', label: l('CustomTip', 'Özel') },
                ].map((item) => {
                  const isSelected = tipType === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setTipType(item.key as any)}
                      data-testid={`tip-btn-${item.key}`}
                      style={{
                        padding: '0.4rem 0.25rem',
                        borderRadius: '6px',
                        border: isSelected ? '2px solid #7c3aed' : '1px solid #e2e8f0',
                        backgroundColor: isSelected ? '#f5f3ff' : '#ffffff',
                        color: isSelected ? '#6d28d9' : '#475569',
                        fontWeight: isSelected ? 800 : 600,
                        fontSize: '0.75rem',
                        cursor: 'pointer',
                      }}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {tipType === 'custom' && (
                <div style={{ position: 'relative' }}>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Bahşiş tutarı..."
                    className="form-input"
                    value={customTipInput}
                    onChange={(e) => setCustomTipInput(e.target.value)}
                    data-testid="custom-tip-input"
                    style={{ minHeight: '38px', width: '100%', borderRadius: '8px', fontSize: '0.85rem' }}
                  />
                  <span style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', fontWeight: 700 }}>
                    ₺
                  </span>
                </div>
              )}

              {parsedTip > 0 && (
                <div style={{ fontSize: '0.75rem', color: '#6d28d9', fontWeight: 700, marginTop: '0.3rem' }}>
                  Eklenen Bahşiş: +{parsedTip.toFixed(2)} ₺ • Toplam Çekim: {(parsedAmount + parsedTip).toFixed(2)} ₺
                </div>
              )}
            </div>
          )}

          {/* 5. TAHSIİL ET BUTONU */}
          {remainingAmount > 0.01 && (
            <button
              type="button"
              onClick={handleAddPayment}
              disabled={!isAmountValid || isSubmitting}
              data-testid="submit-payment-btn"
              style={{
                minHeight: '48px',
                borderRadius: '12px',
                border: 'none',
                backgroundColor: isAmountValid && !isSubmitting ? '#059669' : '#cbd5e1',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '0.95rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                cursor: isAmountValid && !isSubmitting ? 'pointer' : 'not-allowed',
                boxShadow: isAmountValid && !isSubmitting ? '0 2px 8px rgba(5, 150, 105, 0.25)' : 'none',
              }}
            >
              {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <CreditCard size={18} />}
              <span>
                {parsedTip > 0
                  ? `${l('AddPaymentAction', 'Ödemeyi Tahsil Et')} (${(parsedAmount + parsedTip).toFixed(2)} ₺)`
                  : `${l('AddPaymentAction', 'Ödemeyi Tahsil Et')} (${parsedAmount.toFixed(2)} ₺)`}
              </span>
            </button>
          )}

          {/* 6. ALINAN ÖDEMELER BELGE / FİŞ ÖZETİ */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '1rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.65rem' }}>
              <Receipt size={16} color="#059669" />
              <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 800, color: '#0f172a' }}>
                {l('ReceiptSummary', 'Ödeme Makbuzu / Fiş Özeti')}
              </h4>
            </div>

            {(!order.payments || order.payments.length === 0) ? (
              <div style={{ fontSize: '0.78rem', color: '#94a3b8', textAlign: 'center', padding: '0.75rem 0' }}>
                {l('NoPaymentsYet', 'Henüz ödeme alınmadı.')}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {order.payments.map((p, idx) => (
                  <div
                    key={p.id || idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.5rem 0.65rem',
                      borderRadius: '8px',
                      backgroundColor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      fontSize: '0.78rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span style={{ color: '#059669' }}>
                        {getPaymentTypeIcon(p.type ?? p.paymentType ?? PaymentType.Cash)}
                      </span>
                      <div>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>
                          {getPaymentTypeName(p.type ?? p.paymentType ?? PaymentType.Cash)}
                        </div>
                        <div style={{ fontSize: '0.68rem', color: '#64748b' }}>
                          {p.paidAt
                            ? new Date(p.paidAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                            : ''}
                          {p.tip && p.tip > 0 ? ` • Bahşiş: +${p.tip.toFixed(2)} ₺` : ''}
                        </div>
                      </div>
                    </div>

                    <span style={{ fontWeight: 800, color: '#047857', fontSize: '0.85rem' }}>
                      {p.amount.toFixed(2)} ₺
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── FOOTER SABİT KAPAMA ALANI ── */}
        <div
          style={{
            padding: '1.25rem',
            borderTop: '1px solid #e2e8f0',
            backgroundColor: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
          }}
        >
          {/* Kapama Durum Uyarısı */}
          <div
            style={{
              padding: '0.65rem 0.85rem',
              borderRadius: '8px',
              backgroundColor: eligibility.isEligible ? '#ecfdf5' : '#fff7ed',
              border: `1px solid ${eligibility.isEligible ? '#a7f3d0' : '#fed7aa'}`,
              fontSize: '0.75rem',
              fontWeight: 600,
              color: eligibility.isEligible ? '#047857' : '#c2410c',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            {eligibility.isEligible ? (
              <>
                <CheckCircle2 size={16} />
                <span>{l('ReadyToCloseOrder', 'Tüm ödemeler alındı ve satırlar teslim edildi. Sipariş kapatmaya hazır.')}</span>
              </>
            ) : eligibility.hasUnpaidBalance ? (
              <>
                <AlertTriangle size={16} />
                <span>
                  {l('CannotCloseOrderUnpaid', `Kapatmak için kalan ${remainingAmount.toFixed(2)} ₺ tutarın tahsil edilmesi gerekir.`)}
                </span>
              </>
            ) : (
              <>
                <Clock size={16} />
                <span>
                  {l(
                    'CannotCloseOrderNonTerminalLines',
                    `Kapatmak için mutfaktaki/hazır bekleyen ${eligibility.pendingLinesCount} satırın teslim edilmesi gerekir.`
                  )}
                </span>
              </>
            )}
          </div>

          {/* Siparişi Kapat Butonu */}
          <button
            type="button"
            onClick={handleCloseOrder}
            disabled={!eligibility.isEligible || isSubmitting}
            data-testid="drawer-close-order-btn"
            style={{
              minHeight: '46px',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: eligibility.isEligible ? '#059669' : '#cbd5e1',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: '0.9rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              cursor: eligibility.isEligible && !isSubmitting ? 'pointer' : 'not-allowed',
              boxShadow: eligibility.isEligible ? '0 2px 8px rgba(5, 150, 105, 0.25)' : 'none',
            }}
          >
            {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
            <span>{l('CloseOrder', 'Siparişi Kapat')}</span>
          </button>
        </div>
      </div>
      <ConfirmDialog
        isOpen={isDiscountConfirmOpen}
        title={l('ConfirmDiscount', 'Manuel İndirim Onayı')}
        message={l('DiscountEffectPreview', `${Number(discountInput.replace(',', '.')).toFixed(2)} ₺ indirim backend'e gönderilecek; satır dağılımı, kampanya ve vergi tutarları sunucu snapshot'ına göre yenilenecek.`)}
        confirmText={l('ApplyDiscount', 'İndirimi Uygula')}
        cancelText={l('Cancel', 'Vazgeç')}
        loading={isSubmitting}
        onClose={() => setIsDiscountConfirmOpen(false)}
        onConfirm={async () => {
          setIsDiscountConfirmOpen(false);
          await handleApplyDiscount();
        }}
      />
    </div>
  );
};

export default PaymentDrawer;
