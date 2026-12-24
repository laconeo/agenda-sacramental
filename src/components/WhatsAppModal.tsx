import React, { useState, useEffect } from 'react';
import { X, Copy, Check, MessageCircle, ExternalLink } from 'lucide-react';
import { buildWhatsAppUrl } from '../lib/whatsapp.ts';

interface WhatsAppModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  recipientName: string;
  phone: string;
  initialMessage: string;
  defaultCountryCode: string;
}

export function WhatsAppModal({
  open,
  onClose,
  title,
  recipientName,
  phone: initialPhone,
  initialMessage,
  defaultCountryCode,
}: WhatsAppModalProps) {
  const [phone, setPhone] = useState(initialPhone);
  const [message, setMessage] = useState(initialMessage);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setPhone(initialPhone);
    setMessage(initialMessage);
    setCopied(false);
  }, [initialPhone, initialMessage, open]);

  if (!open) return null;

  const waUrl = buildWhatsAppUrl(phone, message, defaultCountryCode);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = message;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#1B2126]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet w-full md:max-w-lg bg-white rounded-t-2xl md:rounded-2xl border border-[#E2E5E9] shadow-xl flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="md:hidden w-10 h-1 bg-[#CFD5DC] rounded-full mx-auto mt-2.5" />

        <div className="px-5 py-4 border-b border-[#ECEFF2] flex items-start justify-between gap-3">
          <div>
            <h3 id="wa-modal-title" className="font-serif text-lg font-semibold text-[#1B2126]">
              {title}
            </h3>
            <p className="text-xs text-[#5C6670] mt-0.5">
              Destinatario: {recipientName || 'Sin nombre'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-w-[40px] min-h-[40px] -mr-2 -mt-1 flex items-center justify-center text-[#5C6670] hover:text-[#1B2126] rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div>
            <label htmlFor="wa-phone" className="block text-xs font-medium text-[#5C6670] mb-1.5">
              Número de WhatsApp (opcional)
            </label>
            <input
              id="wa-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={`Ej. ${defaultCountryCode.replace('+', '')}91155551234`}
              className="w-full min-h-[44px] px-3 py-2 text-sm tabular-nums bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
            />
          </div>

          <div>
            <label htmlFor="wa-msg" className="block text-xs font-medium text-[#5C6670] mb-1.5">
              Mensaje formal (puedes editarlo antes de enviar)
            </label>
            <textarea
              id="wa-msg"
              rows={9}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full p-3 text-sm leading-relaxed bg-[#F9FAFB] border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184] resize-y"
            />
          </div>
        </div>

        <div className="px-5 py-4 border-t border-[#ECEFF2] flex flex-col sm:flex-row gap-2.5 pb-safe">
          <button
            type="button"
            onClick={handleCopy}
            className="flex-1 min-h-[44px] px-4 py-2 text-sm font-medium text-[#1B2126] bg-[#F2F4F6] hover:bg-[#E7EBEF] rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#1F6E51]" />
                Mensaje copiado
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copiar texto
              </>
            )}
          </button>
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#1F6E51] hover:bg-[#17553E] rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            Abrir en WhatsApp
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>
        </div>
      </div>
    </div>
  );
}
