import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';

interface OnboardingModalProps {
  defaultName: string;
  email: string;
  onSubmit: (data: { uumId: string; name: string; phone: string; faculty: string }) => Promise<void>;
  submitting: boolean;
}

const UUM_FACULTIES = [
  'School of Computing (SOC)',
  'School of Business Management (SBM)',
  'School of Economics, Finance & Banking (SEFB)',
  'School of Law (SOL)',
  'School of Government (SOG)',
  'School of Quantitative Sciences (SQS)',
  'School of Multimedia Technology & Communication (SMMTC)',
  'UUM Sports Centre & Staff',
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  defaultName,
  email,
  onSubmit,
  submitting,
}) => {
  const [uumId, setUumId] = useState('');
  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState('');
  const [faculty, setFaculty] = useState(UUM_FACULTIES[0]);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = uumId.trim();
    const cleanName = name.trim();
    const cleanPhone = phone.trim();

    if (!/^[a-zA-Z0-9_-]{3,24}$/.test(cleanId)) {
      setError('UUM Matric or Staff ID must be 3–24 characters (letters, numbers, hyphens, or underscores).');
      return;
    }
    if (cleanName.length < 2 || cleanName.length > 100) {
      setError('Full name must be between 2 and 100 characters.');
      return;
    }
    if (cleanPhone.length > 30) {
      setError('Phone number cannot exceed 30 characters.');
      return;
    }

    setError('');
    await onSubmit({
      uumId: cleanId,
      name: cleanName,
      phone: cleanPhone,
      faculty,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#040914]/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-[#0C192E] border border-blue-400/25 rounded-2xl p-8 shadow-2xl">
        <div className="flex items-center gap-3 text-blue-400 mb-3">
          <ShieldCheck className="w-6 h-6 shrink-0" />
          <span className="text-xs font-medium tracking-wider text-blue-300">
            Universiti Utara Malaysia · Member Registration
          </span>
        </div>

        <h2 className="font-display text-3xl font-bold text-white tracking-tight mb-2">
          Complete Your Campus Gym Profile
        </h2>
        <p className="text-sm text-slate-300 mb-6 leading-relaxed">
          Link your UUM Matric or Staff ID to generate digital QR entry passes and reserve training slots at the Sintok Sports Complex.
        </p>

        {error && (
          <div className="mb-5 p-3.5 rounded-lg bg-rose-950/60 border border-rose-500/30 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              UUM Matric / Staff ID *
            </label>
            <input
              type="text"
              required
              value={uumId}
              onChange={(e) => setUumId(e.target.value)}
              placeholder="e.g., 289412 or staff042"
              className="w-full px-3.5 py-2.5 bg-[#060D1A] border border-blue-400/20 rounded-lg text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
              className="w-full px-3.5 py-2.5 bg-[#060D1A] border border-blue-400/20 rounded-lg text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                UUM Email
              </label>
              <input
                type="email"
                disabled
                value={email}
                className="w-full px-3.5 py-2.5 bg-[#081223] border border-blue-400/10 rounded-lg text-sm text-slate-400 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Phone Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+60 1X-XXXX XXXX"
                className="w-full px-3.5 py-2.5 bg-[#060D1A] border border-blue-400/20 rounded-lg text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Academic School / Department
            </label>
            <select
              value={faculty}
              onChange={(e) => setFaculty(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#060D1A] border border-blue-400/20 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            >
              {UUM_FACULTIES.map((fac) => (
                <option key={fac} value={fac}>
                  {fac}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-2 py-3 px-5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
          >
            {submitting ? 'Saving Campus Profile…' : 'Activate UUM Gym Account'}
          </button>
        </form>
      </div>
    </div>
  );
};
