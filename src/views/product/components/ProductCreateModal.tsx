import React from 'react';
import { ProductFormModal } from './ProductFormModal';
import type { ProductDto } from '../../../api/services';

interface ProductCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (product: ProductDto, branchCount: number) => void;
}

export const ProductCreateModal: React.FC<ProductCreateModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  return (
    <ProductFormModal
      isOpen={isOpen}
      onClose={onClose}
      mode="create"
      onSuccess={(product, branchCount) => onSuccess(product, branchCount)}
    />
  );
};

export default ProductCreateModal;
