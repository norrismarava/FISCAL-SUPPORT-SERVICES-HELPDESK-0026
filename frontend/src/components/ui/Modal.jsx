import { Fragment } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn';

export const Modal = ({
  isOpen, onClose, title, subtitle, children,
  size = 'md', className, headerAccent = true, footer,
}) => {
  const sizes = {
    xs:   'max-w-sm',
    sm:   'max-w-md',
    md:   'max-w-2xl',
    lg:   'max-w-4xl',
    xl:   'max-w-6xl',
    full: 'max-w-7xl',
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        {/* Backdrop */}
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-250"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/40 backdrop-blur-md" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-[0.94] translate-y-4"
              enterTo="opacity-100 scale-100 translate-y-0"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100 translate-y-0"
              leaveTo="opacity-0 scale-[0.96] translate-y-2"
            >
              <Dialog.Panel
                className={cn(
                  'relative w-full transform overflow-hidden rounded-2xl transition-all',
                  'bg-white/95 backdrop-blur-2xl',
                  'border border-white/80',
                  'shadow-[0_24px_80px_rgba(0,0,0,0.22),0_0_0_1px_rgba(255,255,255,0.5)]',
                  sizes[size] ?? sizes.md,
                  className,
                )}
              >
                {/* Gradient accent top bar */}
                {headerAccent && (
                  <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-green-500 via-emerald-400 to-teal-500" />
                )}

                {title && (
                  <div className="flex items-start justify-between px-6 pt-6 pb-5 border-b border-gray-100/80">
                    <div>
                      <Dialog.Title className="text-lg font-bold text-gray-900 leading-tight">
                        {title}
                      </Dialog.Title>
                      {subtitle && (
                        <p className="text-sm text-gray-500 mt-0.5">{subtitle}</p>
                      )}
                    </div>
                    <button
                      onClick={onClose}
                      className={cn(
                        'ml-4 flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-xl',
                        'text-gray-400 hover:text-gray-600 bg-gray-100/80 hover:bg-gray-200/80',
                        'transition-all duration-150 hover:rotate-90',
                      )}
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}

                <div className="p-6">{children}</div>

                {footer && (
                  <div className="px-6 py-4 border-t border-gray-100/80 bg-gray-50/60 rounded-b-2xl">
                    {footer}
                  </div>
                )}
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
};
