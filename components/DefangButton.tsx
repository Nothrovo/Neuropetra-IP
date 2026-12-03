'use client';

import React, { useState } from 'react';
import { defang } from '@/lib/ip-validator';
import { copyTextToClipboard } from '@/lib/clipboard';
import { Copy, Check, ShieldCheck } from 'lucide-react';

export default function DefangButton({ ip }: { ip: string }) {
  const [copiedType, setCopiedType] = useState<'raw' | 'defanged' | null>(null);

  const defangedIp = defang(ip);

  async function copyToClipboard(text: string, type: 'raw' | 'defanged') {
    const success = await copyTextToClipboard(text);
    if (success) {
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    }
  }

  return (
    <div className="inline-flex items-center gap-1.5 text-xs">
      {/* Copy standard IP */}
      <button
        type="button"
        onClick={() => copyToClipboard(ip, 'raw')}
        className="inline-flex items-center gap-1 rounded-control border border-rule bg-paper-3 px-2.5 py-1 text-ink-2 transition-colors hover:bg-paper-hover hover:text-ink whitespace-nowrap"
        title="Copy raw IP"
      >
        {copiedType === 'raw' ? (
          <>
            <Check aria-hidden="true" className="h-3 w-3 text-threat-clean shrink-0" />
            <span className="text-threat-clean font-medium">Copied</span>
          </>
        ) : (
          <>
            <Copy aria-hidden="true" className="h-3 w-3 text-muted shrink-0" />
            <span>Copy</span>
          </>
        )}
      </button>

      {/* Copy defanged IP */}
      <button
        type="button"
        onClick={() => copyToClipboard(defangedIp, 'defanged')}
        className="inline-flex items-center gap-1 rounded-control border border-rule bg-paper-3 px-2.5 py-1 text-ink-2 transition-colors hover:bg-paper-hover hover:text-ink whitespace-nowrap"
        title={`Copy defanged: ${defangedIp}`}
      >
        {copiedType === 'defanged' ? (
          <>
            <Check aria-hidden="true" className="h-3 w-3 text-threat-clean shrink-0" />
            <span className="text-threat-clean font-medium">Defanged</span>
          </>
        ) : (
          <>
            <ShieldCheck aria-hidden="true" className="h-3 w-3 text-muted shrink-0" />
            <span>Defang</span>
          </>
        )}
      </button>
    </div>
  );
}
