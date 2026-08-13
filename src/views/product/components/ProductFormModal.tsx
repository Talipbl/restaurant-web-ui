import React, { useState, useEffect } from 'react';
import {
  Package,
  Layers,
  Building2,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  X,
  HelpCircle,
  ChevronRight,
  Info,
} from 'lucide-react';
import {
  productService,
  categoryService,
  ingredientService,
  organizationUnitService,
  productAvailabilityService,
  type CategoryDto,
  type IngredientDto,
  type OrganizationUnitLookupDto,
  type ProductDto,
  type ProductOrganizationUnitDto,
} from '../../../api/services';
import { productSchema } from '../../../schemas/product';

export interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'edit';
  product?: ProductDto | null;
  onSuccess: (product: ProductDto, branchCount: number, mode: 'create' | 'edit') => void;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  mode,
  product,
  onSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<'general' | 'stock' | 'branches'>('general');

  // Loading states
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Reference datasets
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [ingredients, setIngredients] = useState<IngredientDto[]>([]);
  const [orgUnits, setOrgUnits] = useState<OrganizationUnitLookupDto[]>([]);
  const [currentOuId, setCurrentOuId] = useState<string | null>(null);

  // Initial branch availability map for Edit mode
  const [initialAvailabilityMap, setInitialAvailabilityMap] = useState<Record<string, boolean>>({});

  // Form Fields - Basic Info
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [price, setPrice] = useState<number | ''>('');
  const [currency, setCurrency] = useState('TRY');
  const [unit, setUnit] = useState('adet');
  const [displayOrder, setDisplayOrder] = useState<number>(0);
  const [description, setDescription] = useState('');
  const [isAvailableInMenu, setIsAvailableInMenu] = useState(true);
  const [imageUrl, setImageUrl] = useState('');

  // Form Fields - Stock Behavior
  // 0: Reçeteden Tüket, 1: Doğrudan Stoktan Tüket, 2: Stok Hareketi Yok
  const [stockMode, setStockMode] = useState<number>(0);
  const [stockIngredientId, setStockIngredientId] = useState('');
  const [stockQuantity, setStockQuantity] = useState<number | ''>(1);
  const [stockUnitCode, setStockUnitCode] = useState('');
  const [availableStockUnits, setAvailableStockUnits] = useState<string[]>([]);
  const [loadingUnits, setLoadingUnits] = useState(false);

  // Form Fields - Branches
  const [selectedOuIds, setSelectedOuIds] = useState<string[]>([]);

  // Field Errors
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    setErrors({});
    setServerError(null);
    setActiveTab('general');

    const loadData = async () => {
      setLoadingInitial(true);
      try {
        const [catRes, ingRes, ouCtx] = await Promise.all([
          categoryService.getList().catch(() => []),
          ingredientService.getList({ maxResultCount: 300, isActive: true }).catch(() => ({ items: [] })),
          organizationUnitService.getContext().catch(() => ({ accessibleOrganizationUnits: [], currentOrganizationUnitId: null })),
        ]);

        const activeCats = (catRes || []).filter((c) => c.isActive !== false);
        setCategories(activeCats);
        setIngredients(ingRes?.items || []);

        const ous = ouCtx.accessibleOrganizationUnits || [];
        setOrgUnits(ous);
        setCurrentOuId(ouCtx.currentOrganizationUnitId || null);

        if (mode === 'edit' && product) {
          // Pre-fill Edit Mode fields
          setName(product.name || '');
          setCode(product.code || '');
          setCategoryId(product.categoryId || (activeCats.length > 0 ? activeCats[0].id : ''));
          setPrice(product.price ?? 0);
          setCurrency(product.currency || 'TRY');
          setUnit(product.unit || 'adet');
          setDisplayOrder(product.displayOrder || 0);
          setDescription(product.description || '');
          setIsAvailableInMenu(product.isAvailableInMenu ?? true);
          setImageUrl(product.imageUrl || '');
          setStockMode(product.stockMode ?? 0);
          setStockIngredientId(product.stockIngredientDefinitionId || '');
          setStockQuantity(product.stockQuantity ?? 1);
          setStockUnitCode(product.stockUnitCode || '');

          // Fetch product branch availabilities for edit mode
          try {
            const availList: ProductOrganizationUnitDto[] = await productAvailabilityService.getByProduct(product.id);
            const availMap: Record<string, boolean> = {};
            const availableOuIds: string[] = [];

            ous.forEach((ou) => {
              const record = availList.find((a) => a.organizationUnitId === ou.id);
              const isAvail = record ? record.isAvailable : true;
              availMap[ou.id] = isAvail;
              if (isAvail) availableOuIds.push(ou.id);
            });

            setInitialAvailabilityMap(availMap);
            setSelectedOuIds(availableOuIds);
          } catch {
            setSelectedOuIds(ous.map((o) => o.id));
          }
        } else {
          // Create Mode reset
          setName('');
          setCode(`PRD-${Math.floor(10000 + Math.random() * 90000)}`);
          setCategoryId(activeCats.length > 0 ? activeCats[0].id : '');
          setPrice('');
          setCurrency('TRY');
          setUnit('adet');
          setDisplayOrder(0);
          setDescription('');
          setIsAvailableInMenu(true);
          setImageUrl('');
          setStockMode(0);
          setStockIngredientId('');
          setStockQuantity(1);
          setStockUnitCode('');

          if (ouCtx.currentOrganizationUnitId) {
            setSelectedOuIds([ouCtx.currentOrganizationUnitId]);
          } else if (ous.length > 0) {
            setSelectedOuIds(ous.map((o) => o.id));
          }
        }
      } catch (err) {
        console.error('Failed to load product form metadata:', err);
      } finally {
        setLoadingInitial(false);
      }
    };

    loadData();
  }, [isOpen, mode, product]);

  // Handle Dynamic Unit Narrowing when Stock Ingredient is selected
  useEffect(() => {
    if (stockMode !== 1 || !stockIngredientId) {
      setAvailableStockUnits([]);
      setStockUnitCode('');
      return;
    }

    const selectedIng = ingredients.find((i) => i.id === stockIngredientId);
    if (!selectedIng) return;

    let isMounted = true;
    setLoadingUnits(true);

    const fetchConversions = async () => {
      const unitsSet = new Set<string>();
      if (selectedIng.baseUnitCode) {
        unitsSet.add(selectedIng.baseUnitCode);
      }

      try {
        const conversions = await ingredientService.getUnitConversions(selectedIng.id);
        (conversions || []).forEach((c) => {
          if (c.isActive !== false && c.toUnitCode) {
            unitsSet.add(c.toUnitCode);
          }
        });
      } catch (err) {
        console.warn('Could not load unit conversions for ingredient:', err);
      }

      if (isMounted) {
        const unitsList = Array.from(unitsSet);
        setAvailableStockUnits(unitsList);
        if (unitsList.length > 0 && (!stockUnitCode || !unitsList.includes(stockUnitCode))) {
          setStockUnitCode(unitsList[0]);
        }
        setLoadingUnits(false);
      }
    };

    fetchConversions();

    return () => {
      isMounted = false;
    };
  }, [stockIngredientId, stockMode, ingredients]);

  if (!isOpen) return null;

  const handleSelectAllBranches = () => {
    setSelectedOuIds(orgUnits.map((o) => o.id));
  };

  const handleClearAllBranches = () => {
    setSelectedOuIds([]);
  };

  const handleToggleBranch = (ouId: string) => {
    setSelectedOuIds((prev) =>
      prev.includes(ouId) ? prev.filter((id) => id !== ouId) : [...prev, ouId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setServerError(null);

    // Resolve final organization unit list
    let finalOuIds = [...selectedOuIds];
    if (mode === 'create' && finalOuIds.length === 0 && currentOuId) {
      finalOuIds = [currentOuId];
    }

    const rawPrice = typeof price === 'number' ? price : parseFloat(price as string) || 0;
    const rawQuantity = stockMode === 1 ? (typeof stockQuantity === 'number' ? stockQuantity : parseFloat(stockQuantity as string) || 0) : null;

    const payloadToValidate = {
      name: name.trim(),
      code: code.trim(),
      categoryId,
      price: rawPrice,
      currency: currency.trim() || 'TRY',
      unit: unit.trim() || 'adet',
      description: description.trim() || null,
      imageUrl: imageUrl.trim() || null,
      isAvailableInMenu,
      displayOrder: displayOrder || 0,
      stockMode,
      stockIngredientDefinitionId: stockMode === 1 ? stockIngredientId || null : null,
      stockQuantity: stockMode === 1 ? rawQuantity : null,
      stockUnitCode: stockMode === 1 ? stockUnitCode || null : null,
      organizationUnitIds: finalOuIds,
    };

    // Zod Client-Side Validation
    const validationResult = productSchema.safeParse(payloadToValidate);
    if (!validationResult.success) {
      const fieldErrors: Record<string, string> = {};
      validationResult.error.issues.forEach((issue) => {
        const path = issue.path[0] as string;
        if (path && !fieldErrors[path]) {
          fieldErrors[path] = issue.message;
        }
      });
      setErrors(fieldErrors);

      // Auto-switch tab to where error exists
      if (fieldErrors.name || fieldErrors.code || fieldErrors.categoryId || fieldErrors.price || fieldErrors.unit) {
        setActiveTab('general');
      } else if (fieldErrors.stockIngredientDefinitionId || fieldErrors.stockQuantity || fieldErrors.stockUnitCode) {
        setActiveTab('stock');
      }
      return;
    }

    setSubmitting(true);
    try {
      let resultProduct: ProductDto;

      if (mode === 'edit' && product) {
        // Update product details
        const updatePayload = {
          name: payloadToValidate.name,
          description: payloadToValidate.description,
          price: payloadToValidate.price,
          currency: payloadToValidate.currency,
          unit: payloadToValidate.unit,
          categoryId: payloadToValidate.categoryId,
          isActive: product.isActive,
          imageUrl: payloadToValidate.imageUrl,
          isAvailableInMenu: payloadToValidate.isAvailableInMenu,
          displayOrder: payloadToValidate.displayOrder,
          stockMode: payloadToValidate.stockMode,
          stockIngredientDefinitionId: payloadToValidate.stockIngredientDefinitionId,
          stockQuantity: payloadToValidate.stockQuantity,
          stockUnitCode: payloadToValidate.stockUnitCode,
        };

        resultProduct = await productService.updateProduct(product.id, updatePayload as any);

        // Sync branch availability for Edit mode
        const branchPromises = orgUnits.map((ou) => {
          const wasAvailable = !!initialAvailabilityMap[ou.id];
          const isNowAvailable = selectedOuIds.includes(ou.id);

          if (wasAvailable !== isNowAvailable) {
            return productAvailabilityService.setAvailability(product.id, {
              organizationUnitId: ou.id,
              isAvailable: isNowAvailable,
            });
          }
          return Promise.resolve();
        });

        await Promise.all(branchPromises);
      } else {
        // Create product
        resultProduct = await productService.create(payloadToValidate as any);
      }

      onSuccess(resultProduct, finalOuIds.length, mode);
      onClose();
    } catch (err: any) {
      console.error('Product save failed:', err);
      const resData = err?.response?.data || err?.data;
      const errorMsg = resData?.error?.message || err?.message || 'İşlem sırasında bir hata oluştu.';

      if (errorMsg.includes('DuplicateCode') || errorMsg.includes('code') || resData?.error?.code === 'DuplicateCode') {
        setErrors((prev) => ({ ...prev, code: 'Bu ürün kodu zaten kullanılmaktadır. Lütfen farklı bir kod girin.' }));
        setActiveTab('general');
      } else {
        setServerError(errorMsg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" style={{ background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', zIndex: 1050 }}>
      <div
        className="modal-content animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '860px',
          width: '95%',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: '16px',
          padding: 0,
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          overflow: 'hidden',
          backgroundColor: '#ffffff',
        }}
      >
        {/* Header Bar */}
        <div
          className="product-form-header"
          style={{
            padding: '1.25rem 1.75rem',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'linear-gradient(to right, #f8fafc, #ffffff)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                backgroundColor: '#ecfdf5',
                color: '#10b981',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Package size={22} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>
                {mode === 'edit' ? `Ürün Düzenle: ${product?.name || ''}` : 'Yeni Ürün Oluştur'}
              </h2>
              <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
                Ürünün katalog bilgilerini, stok davranışını ve şube erişimlerini tanımlayın.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-icon"
            onClick={onClose}
            style={{ borderRadius: '50%', width: '36px', height: '36px' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div
          style={{
            display: 'flex',
            gap: '0.5rem',
            padding: '0.75rem 1.75rem 0',
            backgroundColor: '#f8fafc',
            borderBottom: '1px solid #e2e8f0',
            overflowX: 'auto',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            style={{
              padding: '0.75rem 1.25rem',
              minHeight: '44px',
              border: 'none',
              background: 'none',
              borderBottom: activeTab === 'general' ? '3px solid #10b981' : '3px solid transparent',
              fontWeight: activeTab === 'general' ? 600 : 500,
              color: activeTab === 'general' ? '#10b981' : '#64748b',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.95rem',
              outline: 'none',
            }}
          >
            <Package size={18} />
            <span>Genel Bilgiler</span>
            {(errors.name || errors.code || errors.categoryId || errors.price || errors.unit) && (
              <AlertCircle size={16} color="#ef4444" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('stock')}
            style={{
              padding: '0.75rem 1.25rem',
              minHeight: '44px',
              border: 'none',
              background: 'none',
              borderBottom: activeTab === 'stock' ? '3px solid #10b981' : '3px solid transparent',
              fontWeight: activeTab === 'stock' ? 600 : 500,
              color: activeTab === 'stock' ? '#10b981' : '#64748b',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.95rem',
              outline: 'none',
            }}
          >
            <Layers size={18} />
            <span>Stok Yapılandırması</span>
            {(errors.stockIngredientDefinitionId || errors.stockQuantity || errors.stockUnitCode) && (
              <AlertCircle size={16} color="#ef4444" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('branches')}
            style={{
              padding: '0.75rem 1.25rem',
              minHeight: '44px',
              border: 'none',
              background: 'none',
              borderBottom: activeTab === 'branches' ? '3px solid #10b981' : '3px solid transparent',
              fontWeight: activeTab === 'branches' ? 600 : 500,
              color: activeTab === 'branches' ? '#10b981' : '#64748b',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.95rem',
              outline: 'none',
            }}
          >
            <Building2 size={18} />
            <span>Şube Yönetimi ({selectedOuIds.length})</span>
          </button>
        </div>

        {/* Global Error Banner if any */}
        {serverError && (
          <div style={{ padding: '0.85rem 1.75rem', backgroundColor: '#fef2f2', borderBottom: '1px solid #fecaca', color: '#991b1b', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={18} />
            <span>{serverError}</span>
          </div>
        )}

        {/* Modal Form Body */}
        <form onSubmit={handleSubmit} style={{ flex: 1, overflowY: 'auto', padding: '1.5rem 1.75rem' }}>
          {loadingInitial ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b', fontSize: '1rem' }}>
              Form verileri yükleniyor...
            </div>
          ) : (
            <>
              {/* TAB 1: GENEL BİLGİLER */}
              {activeTab === 'general' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  {/* Sub Card: Temel Ürün Bilgileri */}
                  <div style={{ border: '1.5px solid #e2e8f0', borderRadius: '14px', padding: '1.35rem', backgroundColor: '#ffffff' }}>
                    <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.05rem', fontWeight: 600, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Package size={20} color="#10b981" />
                      <span>Temel Ürün Bilgileri</span>
                    </h3>
                    <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.85rem', color: '#64748b' }}>
                      Ürünün katalogda nasıl görüneceğini belirleyen temel detaylar.
                    </p>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                      <div className="form-group">
                        <label className="form-label" style={{ fontWeight: 600 }}>Ürün Adı *</label>
                        <input
                          type="text"
                          className={`form-input ${errors.name ? 'has-error' : ''}`}
                          placeholder="Örn: Ev Yapımı Limonata"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          maxLength={200}
                          style={{ borderColor: errors.name ? '#ef4444' : undefined }}
                        />
                        {errors.name && <div style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '0.25rem' }}>{errors.name}</div>}
                      </div>

                      <div className="form-group">
                        <label className="form-label" style={{ fontWeight: 600 }}>
                          Ürün Kodu <span style={{ fontSize: '0.8rem', fontWeight: 400, color: '#64748b' }}>(Değiştirilemez)</span>
                        </label>
                        <input
                          type="text"
                          className={`form-input ${errors.code ? 'has-error' : ''}`}
                          value={code}
                          disabled
                          style={{ backgroundColor: '#f1f5f9', cursor: 'not-allowed', color: '#475569', fontWeight: 600 }}
                        />
                        <div style={{ color: '#64748b', fontSize: '0.75rem', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <HelpCircle size={14} />
                          <span>Ürün kodu oluşturulduktan sonra değiştirilemez.</span>
                        </div>
                        {errors.code && <div style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '0.25rem' }}>{errors.code}</div>}
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', marginTop: '1rem' }}>
                      <div className="form-group">
                        <label className="form-label" style={{ fontWeight: 600 }}>Kategori *</label>
                        <select
                          className={`form-select ${errors.categoryId ? 'has-error' : ''}`}
                          value={categoryId}
                          onChange={(e) => setCategoryId(e.target.value)}
                          style={{ borderColor: errors.categoryId ? '#ef4444' : undefined }}
                        >
                          <option value="">Kategori seçin</option>
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                        {errors.categoryId && <div style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '0.25rem' }}>{errors.categoryId}</div>}
                      </div>

                      <div className="form-group">
                        <label className="form-label" style={{ fontWeight: 600 }}>Birim *</label>
                        <select className={`form-select ${errors.unit ? 'has-error' : ''}`} value={unit} onChange={(e) => setUnit(e.target.value)}>
                          <option value="adet">Adet</option>
                          <option value="porsiyon">Porsiyon</option>
                          <option value="kg">Kg</option>
                          <option value="litre">Litre</option>
                          <option value="paket">Paket</option>
                          <option value="kutu">Kutu</option>
                        </select>
                        {errors.unit && <div style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '0.25rem' }}>{errors.unit}</div>}
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', marginTop: '1rem' }}>
                      <div className="form-group">
                        <label className="form-label" style={{ fontWeight: 600 }}>Satış Fiyatı *</label>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            className={`form-input ${errors.price ? 'has-error' : ''}`}
                            placeholder="0.00"
                            value={price}
                            onChange={(e) => setPrice(e.target.value === '' ? '' : parseFloat(e.target.value))}
                            style={{ flex: 1, borderColor: errors.price ? '#ef4444' : undefined }}
                          />
                          <select
                            className="form-select"
                            value={currency}
                            onChange={(e) => setCurrency(e.target.value)}
                            style={{ width: '105px' }}
                          >
                            <option value="TRY">TRY</option>
                            <option value="USD">USD</option>
                            <option value="EUR">EUR</option>
                          </select>
                        </div>
                        {errors.price && <div style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '0.25rem' }}>{errors.price}</div>}
                      </div>

                      <div className="form-group">
                        <label className="form-label" style={{ fontWeight: 600 }}>Görüntüleme Sırası</label>
                        <input
                          type="number"
                          className="form-input"
                          placeholder="0"
                          value={displayOrder}
                          onChange={(e) => setDisplayOrder(parseInt(e.target.value) || 0)}
                        />
                      </div>
                    </div>

                    <div className="form-group" style={{ marginTop: '1rem' }}>
                      <label className="form-label" style={{ fontWeight: 600 }}>Açıklama</label>
                      <textarea
                        className="form-input"
                        rows={3}
                        placeholder="Ürün içeriği ve detaylı bilgisi..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        maxLength={2000}
                        style={{ width: '100%', resize: 'vertical', minHeight: '80px' }}
                      />
                    </div>

                    <div style={{ marginTop: '1.25rem', padding: '0.85rem 1.1rem', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1.5px solid #e2e8f0' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', minHeight: '36px' }}>
                        <input
                          type="checkbox"
                          checked={isAvailableInMenu}
                          onChange={(e) => setIsAvailableInMenu(e.target.checked)}
                          style={{ width: '20px', height: '20px', accentColor: '#10b981', cursor: 'pointer' }}
                        />
                        <div>
                          <strong style={{ fontSize: '0.95rem', color: '#0f172a' }}>Menüde Göster</strong>
                          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Aktif edildiğinde ürün müşteri menü panelinde ve POS ekranında görünür olacaktır.</div>
                        </div>
                      </label>
                    </div>
                  </div>

                  {/* Sub Card: Ürün Görseli */}
                  <div style={{ border: '1.5px solid #e2e8f0', borderRadius: '14px', padding: '1.35rem', backgroundColor: '#ffffff' }}>
                    <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.05rem', fontWeight: 600, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <ImageIcon size={20} color="#10b981" />
                      <span>Ürün Görseli</span>
                    </h3>
                    <p style={{ margin: '0 0 1rem 0', fontSize: '0.85rem', color: '#64748b' }}>
                      Katalog ve menüde görünecek yüksek kaliteli ürün fotoğrafı URL'si.
                    </p>

                    <div className="form-group">
                      <label className="form-label" style={{ fontWeight: 600 }}>Görsel URL (Harici)</label>
                      <input
                        type="url"
                        className="form-input"
                        placeholder="https://cdn.example.com/images/product.jpg"
                        value={imageUrl}
                        onChange={(e) => setImageUrl(e.target.value)}
                        maxLength={500}
                      />
                    </div>

                    <div style={{ marginTop: '0.75rem', padding: '0.85rem', backgroundColor: '#eff6ff', borderRadius: '10px', border: '1px solid #bfdbfe', display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                      <Info size={18} color="#2563eb" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <div style={{ fontSize: '0.8rem', color: '#1e40af', lineHeight: '1.4' }}>
                        <strong>ÖNERİ:</strong> Ürün görsellerinin 1:1 kare formatında ve en az 800x800px çözünürlükte olması tavsiye edilir.
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: STOK YAPILANDIRMASI */}
              {activeTab === 'stock' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  <div style={{ border: '1.5px solid #e2e8f0', borderRadius: '14px', padding: '1.35rem', backgroundColor: '#ffffff' }}>
                    <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.05rem', fontWeight: 600, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Layers size={20} color="#10b981" />
                      <span>Stok Davranışı Seçimi</span>
                    </h3>
                    <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.85rem', color: '#64748b' }}>
                      Bu ürün satıldığında stok takibinin nasıl yapılacağını seçin. (Klavye yön tuşları veya dokunmatik ekran ile seçilebilir).
                    </p>

                    {/* Stock Mode Options Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                      {/* Option 0 */}
                      <div
                        tabIndex={0}
                        role="radio"
                        aria-checked={stockMode === 0}
                        onClick={() => {
                          setStockMode(0);
                          setStockIngredientId('');
                          setStockUnitCode('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === ' ' || e.key === 'Enter') {
                            e.preventDefault();
                            setStockMode(0);
                            setStockIngredientId('');
                            setStockUnitCode('');
                          }
                        }}
                        style={{
                          border: stockMode === 0 ? '2px solid #10b981' : '1.5px solid #94a3b8',
                          backgroundColor: stockMode === 0 ? '#f0fdf4' : '#ffffff',
                          borderRadius: '12px',
                          padding: '1.1rem',
                          minHeight: '100px',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          userSelect: 'none',
                          outline: 'none',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                          <strong style={{ fontSize: '0.95rem', color: '#0f172a' }}>Reçeteden Tüket</strong>
                          {stockMode === 0 && <CheckCircle2 size={20} color="#10b981" />}
                        </div>
                        <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b', lineHeight: 1.4 }}>
                          Pizza, burger vb. Satış anında bağlı reçetedeki hammaddeler otomatik düşülür.
                        </p>
                      </div>

                      {/* Option 1 */}
                      <div
                        tabIndex={0}
                        role="radio"
                        aria-checked={stockMode === 1}
                        onClick={() => setStockMode(1)}
                        onKeyDown={(e) => {
                          if (e.key === ' ' || e.key === 'Enter') {
                            e.preventDefault();
                            setStockMode(1);
                          }
                        }}
                        style={{
                          border: stockMode === 1 ? '2px solid #10b981' : '1.5px solid #94a3b8',
                          backgroundColor: stockMode === 1 ? '#f0fdf4' : '#ffffff',
                          borderRadius: '12px',
                          padding: '1.1rem',
                          minHeight: '100px',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          userSelect: 'none',
                          outline: 'none',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                          <strong style={{ fontSize: '0.95rem', color: '#0f172a' }}>Doğrudan Stoktan Tüket</strong>
                          {stockMode === 1 && <CheckCircle2 size={20} color="#10b981" />}
                        </div>
                        <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b', lineHeight: 1.4 }}>
                          Kola, su, paketli ürün. Belirli bir stok hammaddesinden doğrudan eksiltilir.
                        </p>
                      </div>

                      {/* Option 2 */}
                      <div
                        tabIndex={0}
                        role="radio"
                        aria-checked={stockMode === 2}
                        onClick={() => {
                          setStockMode(2);
                          setStockIngredientId('');
                          setStockUnitCode('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === ' ' || e.key === 'Enter') {
                            e.preventDefault();
                            setStockMode(2);
                            setStockIngredientId('');
                            setStockUnitCode('');
                          }
                        }}
                        style={{
                          border: stockMode === 2 ? '2px solid #10b981' : '1.5px solid #94a3b8',
                          backgroundColor: stockMode === 2 ? '#f0fdf4' : '#ffffff',
                          borderRadius: '12px',
                          padding: '1.1rem',
                          minHeight: '100px',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          userSelect: 'none',
                          outline: 'none',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                          <strong style={{ fontSize: '0.95rem', color: '#0f172a' }}>Stok Hareketi Yok</strong>
                          {stockMode === 2 && <CheckCircle2 size={20} color="#10b981" />}
                        </div>
                        <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b', lineHeight: 1.4 }}>
                          Kuver, garsoniye, servis ücreti vb. Stok hareketi tetiklemez.
                        </p>
                      </div>
                    </div>

                    {/* Additional Fields for Direct Stock Mode (Mode 1) */}
                    {stockMode === 1 && (
                      <div
                        style={{
                          marginTop: '1.5rem',
                          padding: '1.35rem',
                          backgroundColor: '#f8fafc',
                          borderRadius: '12px',
                          border: '1.5px dashed #94a3b8',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '1.25rem',
                        }}
                      >
                        <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600, color: '#334155' }}>
                          Doğrudan Stok Tüketim Detayları
                        </h4>

                        <div className="form-group">
                          <label className="form-label" style={{ fontWeight: 600 }}>Stok Malzemesi (Hammadde) *</label>
                          <select
                            className={`form-select ${errors.stockIngredientDefinitionId ? 'has-error' : ''}`}
                            value={stockIngredientId}
                            onChange={(e) => setStockIngredientId(e.target.value)}
                            style={{ borderColor: errors.stockIngredientDefinitionId ? '#ef4444' : undefined }}
                          >
                            <option value="">Stok malzemesi seçin...</option>
                            {ingredients.map((ing) => (
                              <option key={ing.id} value={ing.id}>
                                {ing.name} ({ing.code || 'Kodsuz'}) - Temel Birim: {ing.baseUnitCode}
                              </option>
                            ))}
                          </select>
                          {errors.stockIngredientDefinitionId && (
                            <div style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                              {errors.stockIngredientDefinitionId}
                            </div>
                          )}
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                          <div className="form-group">
                            <label className="form-label" style={{ fontWeight: 600 }}>Düşülecek Miktar *</label>
                            <input
                              type="number"
                              step="0.001"
                              min="0.001"
                              className={`form-input ${errors.stockQuantity ? 'has-error' : ''}`}
                              placeholder="1.0"
                              value={stockQuantity}
                              onChange={(e) => setStockQuantity(e.target.value === '' ? '' : parseFloat(e.target.value))}
                              style={{ borderColor: errors.stockQuantity ? '#ef4444' : undefined }}
                            />
                            {errors.stockQuantity && (
                              <div style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                                {errors.stockQuantity}
                              </div>
                            )}
                          </div>

                          <div className="form-group">
                            <label className="form-label" style={{ fontWeight: 600 }}>Tüketim Birimi *</label>
                            {loadingUnits ? (
                              <div style={{ fontSize: '0.85rem', color: '#64748b', paddingTop: '0.5rem' }}>Birimler süzülüyor...</div>
                            ) : (
                              <select
                                className={`form-select ${errors.stockUnitCode ? 'has-error' : ''}`}
                                value={stockUnitCode}
                                onChange={(e) => setStockUnitCode(e.target.value)}
                                disabled={!stockIngredientId || availableStockUnits.length === 0}
                                style={{ borderColor: errors.stockUnitCode ? '#ef4444' : undefined }}
                              >
                                {!stockIngredientId && <option value="">Önce malzeme seçiniz</option>}
                                {availableStockUnits.map((u) => (
                                  <option key={u} value={u}>
                                    {u}
                                  </option>
                                ))}
                              </select>
                            )}
                            {errors.stockUnitCode && (
                              <div style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                                {errors.stockUnitCode}
                              </div>
                            )}
                            {stockIngredientId && availableStockUnits.length > 0 && (
                              <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
                                Seçilen malzemenin geçerli birimleriyle dinamik olarak daraltılmıştır.
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: ŞUBE YÖNETİMİ */}
              {activeTab === 'branches' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  <div style={{ border: '1.5px solid #e2e8f0', borderRadius: '14px', padding: '1.35rem', backgroundColor: '#ffffff' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                      <div>
                        <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.05rem', fontWeight: 600, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Building2 size={20} color="#10b981" />
                          <span>Satışa Açık Şubeler</span>
                        </h3>
                        <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
                          Ürünün satışa sunulacağı erişilebilir şubeleri belirleyin.
                        </p>
                      </div>

                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={handleSelectAllBranches}
                          style={{ minHeight: '38px', padding: '0.4rem 0.85rem', fontSize: '0.85rem', fontWeight: 600, color: '#047857', backgroundColor: '#ecfdf5', borderColor: '#a7f3d0' }}
                        >
                          Tüm Şubelerde Aç
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={handleClearAllBranches}
                          style={{ minHeight: '38px', padding: '0.4rem 0.85rem', fontSize: '0.85rem' }}
                        >
                          Temizle
                        </button>
                      </div>
                    </div>

                    <div style={{ marginBottom: '1.25rem', padding: '0.85rem 1.1rem', backgroundColor: '#f0fdf4', borderRadius: '10px', border: '1.5px solid #bbf7d0', display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <CheckCircle2 size={18} color="#16a34a" />
                      <span style={{ fontSize: '0.9rem', color: '#15803d', fontWeight: 600 }}>
                        Erişiminiz olan tüm şubelerde satışa açılacak. ({selectedOuIds.length} / {orgUnits.length} şube seçili)
                      </span>
                    </div>

                    {orgUnits.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                        Erişilebilir şube tanımı bulunamadı.
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                        {orgUnits.map((ou) => {
                          const isChecked = selectedOuIds.includes(ou.id);
                          return (
                            <div
                              key={ou.id}
                              tabIndex={0}
                              role="checkbox"
                              aria-checked={isChecked}
                              onClick={() => handleToggleBranch(ou.id)}
                              onKeyDown={(e) => {
                                if (e.key === ' ' || e.key === 'Enter') {
                                  e.preventDefault();
                                  handleToggleBranch(ou.id);
                                }
                              }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.85rem',
                                padding: '0.9rem 1.1rem',
                                minHeight: '52px',
                                borderRadius: '12px',
                                border: isChecked ? '2px solid #10b981' : '1.5px solid #cbd5e1',
                                backgroundColor: isChecked ? '#f0fdf4' : '#ffffff',
                                cursor: 'pointer',
                                userSelect: 'none',
                                transition: 'all 0.15s ease',
                                outline: 'none',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {}} // handled by parent container click
                                style={{ width: '20px', height: '20px', accentColor: '#10b981', cursor: 'pointer' }}
                              />
                              <span style={{ fontWeight: 600, fontSize: '0.95rem', color: '#1e293b' }}>
                                {ou.displayName}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </form>

        {/* Modal Footer Actions Bar */}
        <div
          className="product-form-footer"
          style={{
            padding: '1rem 1.75rem',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#ffffff',
          }}
        >
          <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
            Zorunlu alanları (*) doldurmayı unutmayın.
          </div>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting} style={{ minHeight: '44px', padding: '0.65rem 1.25rem' }}>
              İptal Et
            </button>

            {activeTab !== 'branches' ? (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  if (activeTab === 'general') setActiveTab('stock');
                  else if (activeTab === 'stock') setActiveTab('branches');
                }}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minHeight: '44px', padding: '0.65rem 1.25rem' }}
              >
                <span>Sonraki Adım</span>
                <ChevronRight size={18} />
              </button>
            ) : null}

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSubmit}
              disabled={submitting}
              style={{
                backgroundColor: '#10b981',
                borderColor: '#10b981',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.65rem 1.5rem',
                minHeight: '44px',
              }}
            >
              <Package size={20} />
              <span>{submitting ? 'Kaydediliyor...' : mode === 'edit' ? 'Değişiklikleri Kaydet' : 'Ürünü Kaydet'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductFormModal;
