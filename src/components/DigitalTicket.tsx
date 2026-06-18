import React, { useState } from "react";
import QRCode from "react-qr-code";
import { Team } from "../types";
import { Download, X, Trophy, CheckCircle2 } from "lucide-react";

interface DigitalTicketProps {
  team: Team;
  onClose: () => void;
}

export default function DigitalTicket({ team, onClose }: DigitalTicketProps) {
  const [ticketAuthInput, setTicketAuthInput] = useState("");
  const [ticketAuthError, setTicketAuthError] = useState("");
  const [showOfficialTicket, setShowOfficialTicket] = useState(false);

  const handleTicketAuth = (e: React.FormEvent) => {
    e.preventDefault();
    if (!team) return;

    // Very simple pseudo-auth for "Captain/Coach" by matching the provided contact number
    const normalize = (num: string) => num.replace(/\D/g, "");

    if (normalize(ticketAuthInput) === normalize(team.contactNumber)) {
      setShowOfficialTicket(true);
      setTicketAuthError("");
    } else {
      setTicketAuthError("Incorrect contact number. Only the registered contact number can download the official pass.");
    }
  };

  return (
    <>
      {/* Ticket Authentication Modal */}
      {!showOfficialTicket && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-4 border-b border-slate-850 flex items-center justify-between bg-slate-950/50">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-orange-500" /> Print Official Pass
              </h3>
              <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6">
              <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                To download and print the official tournament pass for <strong className="text-white">{team.name}</strong>, please confirm your registered Captain/Coach Contact Number.
              </p>
              <form onSubmit={handleTicketAuth} className="space-y-4">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">Contact Number</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 0300-1234567"
                    className="w-full bg-slate-950 border border-slate-800 text-white text-sm px-3 py-2 rounded-lg focus:ring-1 focus:ring-orange-500 outline-none"
                    value={ticketAuthInput}
                    onChange={(e) => setTicketAuthInput(e.target.value)}
                  />
                  {ticketAuthError && <p className="text-red-400 text-[10px] mt-1 font-semibold">{ticketAuthError}</p>}
                </div>
                <button type="submit" className="w-full bg-orange-500 hover:bg-orange-600 text-slate-950 font-black text-xs py-2.5 rounded-lg transition-colors cursor-pointer">
                  Authenticate & Generate Pass
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Printable Official Ticket Modal */}
      {showOfficialTicket && (
        <div className="fixed inset-0 bg-slate-950/95 z-50 flex flex-col pt-10 px-4 overflow-y-auto print:bg-white print:p-0 print:pt-0">
          <div className="w-full max-w-md mx-auto mb-6 flex justify-between items-center print:hidden">
            <button onClick={onClose} className="text-slate-400 flex items-center gap-1 hover:text-white transition-colors cursor-pointer text-xs font-bold">
              <X className="w-4 h-4" /> Close
            </button>
            <button onClick={() => window.print()} className="bg-orange-500 hover:bg-orange-600 text-slate-950 font-black py-2 px-5 rounded-lg text-xs flex items-center gap-2 cursor-pointer transition-colors shadow-lg shadow-orange-500/20">
              <Download className="w-4 h-4" /> Print / Save PDF
            </button>
          </div>

          <div className="bg-slate-900 border-2 border-orange-500/30 rounded-2xl w-full max-w-md mx-auto overflow-hidden shadow-2xl relative print:border-black print:bg-white print:shadow-none print:w-[100mm] print:rounded-none">
            {/* Header */}
            <div className="bg-orange-500 p-4 text-slate-950 text-center relative print:bg-black print:text-white">
              <h2 className="text-xl font-black uppercase tracking-widest leading-none">Official Pass</h2>
              <p className="text-[10px] font-bold mt-1 opacity-80 uppercase tracking-widest">All Pakistan Volleyball Championship</p>
            </div>

            <div className="p-6 space-y-6 print:text-black">
              {/* Team Info */}
              <div className="flex items-center gap-4">
                {team.logoUrl ? (
                  <img src={team.logoUrl} alt="Logo" className="w-16 h-16 rounded object-cover shadow-lg border border-slate-800 print:border-gray-300" />
                ) : (
                  <div className="w-16 h-16 rounded bg-slate-800 border-2 border-slate-700 flex items-center justify-center font-black text-2xl text-slate-400 uppercase print:bg-gray-100 print:border-gray-300 print:text-gray-500">
                    {team.name[0]}
                  </div>
                )}
                <div>
                  <h3 className="text-2xl font-black text-white leading-tight uppercase print:text-black">{team.name}</h3>
                  <span className="inline-flex items-center gap-1 text-xs text-orange-400 font-bold mt-1 bg-orange-500/10 px-2 py-0.5 rounded print:text-black print:bg-transparent print:p-0">
                    <CheckCircle2 className="w-3 h-3" /> VERIFIED ENTRY
                  </span>
                </div>
              </div>

              {/* Grid Data */}
              <div className="grid grid-cols-2 gap-4 text-left border-y border-slate-800 py-4 print:border-gray-300">
                <div>
                  <span className="block text-[8px] text-slate-500 uppercase font-bold tracking-wider mb-0.5 print:text-gray-500">City / Region</span>
                  <span className="text-sm font-bold text-slate-200 print:text-black">{team.city}</span>
                </div>
                <div>
                  <span className="block text-[8px] text-slate-500 uppercase font-bold tracking-wider mb-0.5 print:text-gray-500">Coach / Captain</span>
                  <span className="text-sm font-bold text-slate-200 print:text-black">{team.coach}</span>
                </div>
                <div>
                  <span className="block text-[8px] text-slate-500 uppercase font-bold tracking-wider mb-0.5 print:text-gray-500">Entry Fee</span>
                  <span className="text-sm font-bold text-slate-200 print:text-black">Paid (Rs. {team.paymentDetails?.amount || 5000})</span>
                </div>
                <div>
                  <span className="block text-[8px] text-slate-500 uppercase font-bold tracking-wider mb-0.5 print:text-gray-500">Roster Size</span>
                  <span className="text-sm font-bold text-slate-200 print:text-black">{team.players.length} Players</span>
                </div>
              </div>

              {/* Notice */}
              <div className="text-center text-[10px] text-slate-400 font-semibold leading-relaxed print:text-gray-600">
                Present this official ticket pass at the tournament registration desk. This pass confirms that tournament entry fees and roster have been cleared and verified by the administration.
              </div>

              {/* QR Code */}
              <div className="pt-2 text-center flex flex-col items-center opacity-90 print:opacity-100">
                <div className="bg-white p-2 rounded-lg inline-block print:p-0 print:rounded-none">
                  <QRCode value={`APVC-TICKET-${team.id}`} size={90} className="print:w-24 print:h-24" />
                </div>
                <span className="font-mono text-[9px] tracking-[0.2em] mt-2 text-slate-500 font-bold print:text-black">{team.id.toUpperCase().substring(0, 16)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
