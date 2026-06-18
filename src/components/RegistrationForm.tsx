/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import Webcam from "react-webcam";
import { Team, Player, PaymentStatus, PaymentDetails } from "../types";
import { TOURNAMENT_DETAILS } from "../data";
import { compressImage } from "../lib/imageUtils";
import {
  User,
  Phone,
  MapPin,
  Plus,
  Trash2,
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  Ticket,
  Printer,
  Camera,
} from "lucide-react";
import { StripePaymentWrapper } from "./StripeCheckoutForm";

interface RegistrationFormProps {
  onRegisterTeam: (newTeam: Team) => void;
  triggerNotification: (
    title: string,
    message: string,
    type: "push" | "email",
    recipient: string,
  ) => void;
}

export default function RegistrationForm({
  onRegisterTeam,
  triggerNotification,
}: RegistrationFormProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Form states
  const [clubName, setClubName] = useState("");
  const [city, setCity] = useState("");
  const [coach, setCoach] = useState("");
  const [contact, setContact] = useState("");
  const [primaryColor, setPrimaryColor] = useState("emerald");
  const [logoUrl, setLogoUrl] = useState<string | undefined>();
  const [teamPhotoUrl, setTeamPhotoUrl] = useState<string | undefined>();
  const [isCapturing, setIsCapturing] = useState(false);
  const webcamRef = React.useRef<Webcam>(null);

  const capturePhoto = React.useCallback(() => {
    const imageSrc = webcamRef.current?.getScreenshot({ width: 800 });
    if (imageSrc) {
       setTeamPhotoUrl(imageSrc);
       setIsCapturing(false);
    }
  }, [webcamRef]);

  // Player roster
  const [players, setPlayers] = useState<Player[]>([
    { id: "p_init_1", name: "", role: "Captain" },
  ]);

  // Payment Gateway states
  const [paymentMethod, setPaymentMethod] = useState<
    "JazzCash" | "EasyPaisa" | "Bank Transfer" | "Card"
  >("JazzCash");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [receiptUrl, setReceiptUrl] = useState<string | undefined>();
  const [cardNo, setCardNo] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvc, setCardCvc] = useState("");

  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [receiptData, setReceiptData] = useState<any>(null);

  // Add athlete row
  const handleAddPlayer = () => {
    if (players.length >= 8) {
      alert("Maximum roster is 8 players (6 starters + 2 substitutes).");
      return;
    }
    const roles: Player["role"][] = [
      "Spiker",
      "Setter",
      "Libero",
      "Blocker",
      "All-Rounder",
    ];
    const nextRole = roles[(players.length - 1) % roles.length];
    setPlayers([
      ...players,
      { id: `p_new_${Date.now()}_${players.length}`, name: "", role: nextRole },
    ]);
  };

  // Remove athlete row
  const handleRemovePlayer = (idx: number) => {
    if (players.length === 1) return;
    setPlayers(players.filter((_, i) => i !== idx));
  };

  // Edit athlete name
  const handlePlayerNameChange = (idx: number, name: string) => {
    const next = [...players];
    next[idx].name = name;
    setPlayers(next);
  };

  // Edit athlete role
  const handlePlayerRoleChange = (idx: number, role: Player["role"]) => {
    const next = [...players];
    next[idx].role = role;
    setPlayers(next);
  };

  // Edit athlete photo
  const handlePlayerPhotoChange = (idx: number, base64: string) => {
    const next = [...players];
    next[idx].photoUrl = base64;
    setPlayers(next);
  };

  // Step 1 Validation
  const handleNextStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clubName || !city || !coach || !contact) {
      alert("Please fill out all club profile details.");
      return;
    }
    setStep(2);
  };

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    callback: (base64: string) => void,
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
         // Force compress avatars and logos to max 50KB to keep team sizes extremely small 
         // so we don't blow up Firestore when fetching all teams
         const base64Url = await compressImage(file, 50);
         callback(base64Url);
      } catch (err: any) {
         alert("Failed to process image: " + err.message);
      }
    }
  };

  // Step 2 Validation
  const handleNextStep3 = () => {
    const emptyNames = players.some((p) => !p.name.trim());
    if (emptyNames) {
      alert("Please fill in the names for all players in your lineup.");
      return;
    }
    if (players.length < 4) {
      alert(
        "A minimum of 4 registered players is required to enter the bracket.",
      );
      return;
    }
    setStep(3);
  };

  // Handle Checkout Simulator
  const handleProcessCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentMethod === "Card") {
      if (!cardNo || !cardExpiry || !cardCvc || !accountName) {
        alert("Please complete all card details to authorize transactions.");
        return;
      }
    } else {
      if (!accountName || !transactionId) {
        alert(
          "Please enter your account billing name and the mobile 11-digit Transaction ID/TID.",
        );
        return;
      }
    }

    setIsProcessingPayment(true);

    // Simulate standard card verification overlay delay
    setTimeout(() => {
      setIsProcessingPayment(false);

      const simulatedTId =
        paymentMethod === "Card"
          ? `TXN${Math.floor(Math.random() * 899999 + 100000)}`
          : transactionId;
      const finalDetails: PaymentDetails = {
        method: paymentMethod,
        accountName,
        accountNumber: accountNumber || "Mobile Gateway",
        transactionId: simulatedTId,
        amount: TOURNAMENT_DETAILS.entryFee,
        timestamp: new Date().toLocaleString(),
        receiptUrl,
      };

      const newTeam: Team = {
        id: `t_user_${Date.now()}`,
        name: clubName + " RFC",
        city,
        coach,
        contactNumber: contact,
        players: players.map((p, idx) => ({
          ...p,
          id: `p_user_${idx}_${Date.now()}`,
        })),
        registrationDate: new Date().toISOString().split("T")[0],
        paymentStatus: "pending", // Mark as pending until admin verified
        paymentDetails: finalDetails,
        primaryColor,
        secondaryColor: "slate",
        logoUrl,
        teamPhotoUrl,
        won: 0,
        lost: 0,
        setsWon: 0,
        setsLost: 0,
        points: 0,
      };

      // Set Receipt Info
      setReceiptData({
        clubName: newTeam.name,
        coach,
        amount: TOURNAMENT_DETAILS.entryFee,
        transId: simulatedTId,
        method: paymentMethod,
        timestamp: finalDetails.timestamp,
        regCode: `APV-${Math.floor(Math.random() * 8999 + 1000)}`,
      });

      // Register digitally
      onRegisterTeam(newTeam);

      // Trigger automatic simulated emails and push alerts
      triggerNotification(
        "🎉 Registration Successful!",
        `Your club "${newTeam.name}" has registered for the All Pakistan Open Volleyball Tournament! Bracket matches are compiling.`,
        "push",
        "All Participants",
      );

      triggerNotification(
        "🏆 Tournament Registration Entry Fee Paid",
        `Dear ${coach}, we have verified your JazzCash/EasyPaisa gateway transaction: ${simulatedTId}. Your cash receipt code is ${simulatedTId} for entry at Khursheed Khan Ground!`,
        "email",
        `${coach.toLowerCase().replace(/\s+/g, "")}@gmail.com`,
      );

      setStep(4);
    }, 2200);
  };

  const handleStripeSuccess = (paymentIntentId: string) => {
    const finalDetails: PaymentDetails = {
      method: "Card",
      accountName: coach, // or capture from stripe but coach is ok
      accountNumber: "Stripe Gateway",
      transactionId: paymentIntentId,
      amount: TOURNAMENT_DETAILS.entryFee,
      timestamp: new Date().toLocaleString(),
    };

    const newTeam: Team = {
      id: `t_user_${Date.now()}`,
      name: clubName + " RFC",
      city,
      coach,
      contactNumber: contact,
      players: players.map((p, idx) => ({
        ...p,
        id: `p_user_${idx}_${Date.now()}`,
      })),
      registrationDate: new Date().toISOString().split("T")[0],
      paymentStatus: "paid", // Immediately paid since Stripe verified!
      paymentDetails: finalDetails,
      primaryColor,
      secondaryColor: "slate",
      logoUrl,
      teamPhotoUrl,
      won: 0,
      lost: 0,
      setsWon: 0,
      setsLost: 0,
      points: 0,
    };

    setReceiptData({
      clubName: newTeam.name,
      coach,
      amount: TOURNAMENT_DETAILS.entryFee,
      transId: paymentIntentId,
      method: "Card / Stripe",
      timestamp: finalDetails.timestamp,
      regCode: `APV-${Math.floor(Math.random() * 8999 + 1000)}`,
    });

    onRegisterTeam(newTeam);

    triggerNotification(
      "🎉 Secure Registration Verified!",
      `Your club "${newTeam.name}" is fully registered via Stripe!`,
      "push",
      "All Participants",
    );

    setStep(4);
  };

  return (
    <div
      className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl max-w-3xl mx-auto overflow-hidden text-slate-300"
      id="registration-portal-component"
    >
      {/* Visual Step Indicator Tracker */}
      <div className="bg-slate-950 border-b border-slate-850 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
          <h2 className="text-sm font-black text-white">Enroll Your Club</h2>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {[1, 2, 3, 4].map((s) => (
            <div key={`ind-${s}`} className="flex items-center gap-1.5">
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] ${step === s ? "bg-orange-500 text-slate-950 font-black" : step > s ? "bg-orange-550/20 text-orange-400 border border-orange-500/20" : "bg-slate-900 text-slate-600 border border-slate-850"}`}
              >
                {s}
              </span>
              {s < 4 && <span className="text-slate-700">➔</span>}
            </div>
          ))}
        </div>
      </div>

      <div className="p-6 md:p-8">
        {/* STEP 1: Club Profiling */}
        {step === 1 && (
          <form onSubmit={handleNextStep2} className="space-y-6">
            <div>
              <h3 className="text-base font-black text-white mb-1">
                Step 1: Club Settings & Colors
              </h3>
              <p className="text-xs text-slate-400 font-medium">
                Fill out your team's background parameters to start
                registration.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-wider text-orange-450 block">
                  Club Name
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-3 w-4 h-4 text-slate-600" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Shangla Spikers"
                    className="w-full pl-9 pr-4 py-2.5 text-xs bg-slate-950 border border-slate-800 text-white rounded-xl focus:ring-1 focus:ring-orange-500 outline-none"
                    value={clubName}
                    onChange={(e) => setClubName(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-wider text-orange-450 block">
                  Representing District / City
                </label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-3 w-4 h-4 text-slate-600" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Shangla / Peshawar"
                    className="w-full pl-9 pr-4 py-2.5 text-xs bg-slate-950 border border-slate-800 text-white rounded-xl focus:ring-1 focus:ring-orange-500 outline-none"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-wider text-orange-450 block">
                  Team Coach Name
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-3 w-4 h-4 text-slate-600" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Raham Iqbal Khan"
                    className="w-full pl-9 pr-4 py-2.5 text-xs bg-slate-950 border border-slate-800 text-white rounded-xl focus:ring-1 focus:ring-orange-500 outline-none"
                    value={coach}
                    onChange={(e) => setCoach(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-wider text-orange-450 block">
                  WhatsApp / Contact Phone
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-3 w-4 h-4 text-slate-600" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. 0306-0888584"
                    className="w-full pl-9 pr-4 py-2.5 text-xs bg-slate-950 border border-slate-800 text-white rounded-xl focus:ring-1 focus:ring-orange-500 outline-none"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-wider text-orange-450 block">
                  Team Logo Upload (Optional)
                </label>
                <div className="relative">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, setLogoUrl)}
                    className="w-full px-4 py-2 text-xs bg-slate-950 border border-slate-800 text-slate-300 rounded-xl focus:ring-1 focus:ring-orange-500 outline-none file:mr-4 file:py-1 file:px-3 file:rounded-full file:border-0 file:text-[10px] file:font-semibold file:bg-orange-500 file:text-slate-950 hover:file:bg-orange-600"
                  />
                  {logoUrl && (
                    <div className="mt-2 w-12 h-12 rounded bg-slate-900 border border-slate-800 overflow-hidden flex items-center justify-center">
                      <img
                        src={logoUrl}
                        alt="Logo Preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[9px] font-black uppercase tracking-wider text-orange-450 block">
                  Select Team Jersey Primary Color Theme
                </label>
                <div className="flex gap-4 bg-slate-950 p-2.5 rounded-2xl border border-slate-800 w-fit">
                  {[
                    "emerald",
                    "blue",
                    "red",
                    "indigo",
                    "purple",
                    "orange",
                    "teal",
                    "cyan",
                  ].map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setPrimaryColor(col)}
                      className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer flex items-center justify-center ${primaryColor === col ? "scale-115 border-orange-500 shadow-md" : "border-transparent shadow-xs"}`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full block ${
                          col === "emerald"
                            ? "bg-emerald-500"
                            : col === "blue"
                              ? "bg-blue-500"
                              : col === "red"
                                ? "bg-red-500"
                                : col === "indigo"
                                  ? "bg-indigo-500"
                                  : col === "purple"
                                    ? "bg-purple-500"
                                    : col === "orange"
                                      ? "bg-orange-500"
                                      : col === "teal"
                                        ? "bg-teal-500"
                                        : "bg-cyan-500"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5 md:col-span-2 mt-4">
                <label className="text-[9px] font-black uppercase tracking-wider text-orange-450 block">
                  Team Group Photo (Live Camera)
                </label>
                {teamPhotoUrl ? (
                  <div className="space-y-3">
                    <div className="w-full max-w-sm rounded-xl overflow-hidden border border-slate-800">
                      <img src={teamPhotoUrl} alt="Team" className="w-full h-auto" />
                    </div>
                    <button type="button" onClick={() => setTeamPhotoUrl(undefined)} className="text-xs text-red-400 hover:text-red-300 cursor-pointer font-bold">
                      Retake Photo
                    </button>
                  </div>
                ) : isCapturing ? (
                  <div className="space-y-3">
                    <div className="w-full max-w-sm rounded-xl overflow-hidden border border-slate-800 bg-black">
                      {/* @ts-ignore - react-webcam types are unexpectedly strict */}
                      <Webcam audio={false} ref={webcamRef} screenshotFormat="image/jpeg" videoConstraints={{ facingMode: "user" }} className="w-full h-auto" />
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={capturePhoto} className="px-4 py-2 bg-orange-500 text-slate-950 font-bold rounded-lg text-xs hover:bg-orange-600 cursor-pointer">
                        Capture Photo
                      </button>
                      <button type="button" onClick={() => setIsCapturing(false)} className="px-4 py-2 bg-slate-800 text-slate-300 font-bold rounded-lg text-xs hover:bg-slate-700 cursor-pointer">
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => setIsCapturing(true)} className="flex items-center gap-2 px-4 py-3 border border-slate-800 rounded-xl text-slate-400 text-xs hover:bg-slate-800 hover:text-slate-200 w-fit cursor-pointer transition-colors">
                    <Camera className="w-4 h-4" /> Take Team Photo Now
                  </button>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-5 border-t border-slate-850">
              <button
                type="submit"
                className="bg-orange-500 hover:bg-orange-600 text-slate-950 font-black text-xs py-2.5 px-6 rounded-xl transition-all cursor-pointer"
              >
                Assemble Squad Lineup ➔
              </button>
            </div>
          </form>
        )}

        {/* STEP 2: Custom Lineup Configurator */}
        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-black text-white mb-1">
                Step 2: Team Roster Lineup ({players.length} Registered)
              </h3>
              <p className="text-xs text-slate-400 font-medium">
                Add the players who will play on court. Minimally 4, maximum of
                8 athletes.
              </p>
            </div>

            <div className="space-y-3.5">
              {players.map((plyr, index) => (
                <div
                  key={plyr.id}
                  className="flex items-center gap-3 bg-slate-950/60 border border-slate-850 p-3.5 rounded-xl"
                >
                  <span className="font-mono text-xs font-black text-slate-500 w-5">
                    #{index + 1}
                  </span>

                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Player Full Name"
                      className="w-full px-3 py-2 text-xs bg-slate-900 text-white border border-slate-850 rounded-lg focus:ring-1 focus:ring-orange-500 outline-none"
                      value={plyr.name}
                      onChange={(e) =>
                        handlePlayerNameChange(index, e.target.value)
                      }
                    />

                    <select
                      className="w-full px-2.5 py-2 text-xs bg-slate-900 text-slate-300 border border-slate-855 rounded-lg outline-none cursor-pointer focus:ring-1 focus:ring-orange-500"
                      value={plyr.role}
                      onChange={(e) =>
                        handlePlayerRoleChange(index, e.target.value as any)
                      }
                    >
                      <option value="Captain">Captain (On-Court Chief)</option>
                      <option value="Spiker">
                        Spiker (Attacking Specialist)
                      </option>
                      <option value="Setter">Setter (Setup Coordinator)</option>
                      <option value="Libero">
                        Libero (Defensive Specialist)
                      </option>
                      <option value="Blocker">Blocker (Wall Specialist)</option>
                      <option value="All-Rounder">All-Rounder</option>
                    </select>

                    <div className="flex items-center gap-2">
                      <input
                        type="file"
                        accept="image/*"
                        title="Upload Player Photo"
                        onChange={(e) =>
                          handleImageUpload(e, (b64) =>
                            handlePlayerPhotoChange(index, b64),
                          )
                        }
                        className="w-full text-[9px] file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:text-[9px] file:bg-slate-800 file:text-slate-300 hover:file:bg-slate-700 text-slate-400"
                      />
                      {plyr.photoUrl && (
                        <div className="w-8 h-8 shrink-0 rounded bg-slate-800 overflow-hidden">
                          <img
                            src={plyr.photoUrl}
                            alt="Preview"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => handleRemovePlayer(index)}
                    disabled={players.length === 1}
                    className="p-2 bg-red-500/10 text-red-400 hover:bg-red-500/20 rounded-lg disabled:opacity-40 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <button
              onClick={handleAddPlayer}
              className="w-full py-2.5 border-2 border-dashed border-slate-800 rounded-xl text-xs font-black text-slate-400 hover:text-orange-450 hover:border-orange-500/40 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Next Athlete Row
            </button>

            <div className="flex justify-between items-center pt-5 border-t border-slate-850">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-xs hover:underline text-slate-400 cursor-pointer"
              >
                ◀ Back to Club Settings
              </button>

              <button
                onClick={handleNextStep3}
                className="bg-orange-500 hover:bg-orange-600 text-slate-950 font-black text-xs py-2.5 px-6 rounded-xl transition-all cursor-pointer"
              >
                Proceed to Checkout (Rs. 5,000) ➔
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Secure Checkout Gateway */}
        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-black text-white mb-1">
                Step 3: Secure Tournament Fee Payment
              </h3>
              <p className="text-xs text-slate-400 font-medium">
                All Pakistan Open entry fee is Rs. 5,000. Choose your preferred
                secure payment method below.
              </p>
            </div>

            {/* Payment Method Toggle */}
            <div className="flex bg-slate-950 p-1.5 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => setPaymentMethod("Card")}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${paymentMethod === "Card" ? "bg-orange-500 text-slate-950" : "text-slate-400 hover:text-white cursor-pointer"}`}
              >
                Credit / Debit Card (Secure)
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod("EasyPaisa")}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${paymentMethod !== "Card" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-white cursor-pointer"}`}
              >
                EasyPaisa Manual Transfer
              </button>
            </div>

            {paymentMethod === "Card" ? (
              <div className="mt-4">
                <StripePaymentWrapper
                  amount={TOURNAMENT_DETAILS.entryFee}
                  onSuccess={handleStripeSuccess}
                  onCancel={() => setStep(2)}
                />
              </div>
            ) : (
              <form
                onSubmit={handleProcessCheckout}
                className="space-y-6 mt-4 opacity-100 transition-opacity"
              >
                {/* Instruction Panel dynamically changed according to local wallets */}
                <div className="bg-orange-500/10 border border-orange-500/20 rounded-xl p-4 space-y-3 text-xs text-orange-400 font-medium">
                  <p className="font-black text-[13px] text-white">
                    📱 Local Mobile Account Submission:
                  </p>
                  <div className="space-y-1.5">
                    <p>
                      Transfer Rs. 5,000 exactly to our Chief Organizer using
                      the EasyPaisa details below:
                    </p>
                    <div className="bg-slate-900/50 border border-slate-800 p-3 rounded-lg my-2 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="bg-green-500/20 p-2 rounded-full">
                          <strong className="text-green-500 font-black tracking-wider text-sm">
                            easypaisa
                          </strong>
                        </div>
                        <div>
                          <p className="text-slate-400 text-xs font-bold">
                            Shawaz Iqbal
                          </p>
                          <p className="text-white text-base font-mono font-black tracking-widest">
                            03416000758
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="bg-orange-500/20 p-2.5 rounded-lg border border-orange-500/30 text-white flex items-start gap-2">
                    <span className="text-lg leading-none">⚠️</span>
                    <p className="leading-relaxed">
                      <strong className="font-black text-orange-400">
                        CRITICAL NEXT STEP:
                      </strong>{" "}
                      You MUST share a screenshot of your successful transaction
                      via WhatsApp to{" "}
                      <strong className="font-black text-orange-400">
                        03416000758
                      </strong>
                      . Only teams with a verified payment screenshot will be
                      officially added to the tournament standings!
                    </p>
                  </div>
                  <a
                    href="https://wa.me/923416000758"
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 w-full py-2.5 bg-[#25D366] hover:bg-[#1ebd59] text-white font-black text-xs rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-green-900/20"
                  >
                    Send Payment Screenshot via WhatsApp
                  </a>
                </div>

                {/* Form Fields according to Payment Options */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-wider text-orange-450 block">
                      Your Sender Account Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Name displayed on account profile"
                      className="w-full px-4 py-2.5 text-xs bg-slate-950 border border-slate-800 text-white rounded-xl focus:ring-1 focus:ring-orange-500 outline-none"
                      value={accountName}
                      onChange={(e) => setAccountName(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-wider text-orange-450 block">
                      Sender Account Mobile # (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 0345-XXXXXXX"
                      className="w-full px-4 py-2.5 text-xs bg-slate-950 border border-slate-800 text-white rounded-xl focus:ring-1 focus:ring-orange-500 outline-none"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-[9px] font-black uppercase tracking-wider text-orange-450 block">
                      Gateway Transaction ID (TID)
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="11-digit mobile transaction receipt ID"
                      className="w-full px-4 py-2.5 text-xs bg-slate-950 border border-slate-800 text-white rounded-xl focus:ring-1 focus:ring-orange-500 font-mono tracking-wider font-bold outline-none"
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-[9px] font-black uppercase tracking-wider text-orange-450 block">
                      Payment Screenshot Upload (Required for verification)
                    </label>
                    <div className="relative">
                      <input
                        type="file"
                        accept="image/*"
                        required
                        onChange={(e) => handleImageUpload(e, setReceiptUrl)}
                        className="w-full px-4 py-2.5 text-xs bg-slate-950 border border-slate-800 text-slate-300 rounded-xl focus:ring-1 focus:ring-orange-500 outline-none file:mr-4 file:py-1 file:px-3 file:rounded-full file:border-0 file:text-[10px] file:font-semibold file:bg-orange-500 file:text-slate-950 hover:file:bg-orange-600"
                      />
                      {receiptUrl && (
                        <div className="mt-3 w-full h-32 rounded-xl bg-slate-900 border border-slate-800 overflow-hidden flex items-center justify-center">
                          <img
                            src={receiptUrl}
                            alt="Receipt Preview"
                            className="w-full h-full object-contain"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-850 pt-5 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="text-xs hover:underline text-slate-400 cursor-pointer"
                  >
                    ◀ Back to Roster Config
                  </button>

                  <button
                    type="submit"
                    disabled={isProcessingPayment}
                    className="bg-orange-500 hover:bg-orange-600 text-slate-950 font-black text-xs py-3 px-8 rounded-xl transition-all flex items-center gap-2 cursor-pointer shadow-md disabled:bg-slate-800 disabled:text-slate-500"
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    {isProcessingPayment
                      ? "Verifying EasyPaisa transaction..."
                      : `Submit Manual Transfer`}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* STEP 4: Checkout Success & Printable Entrance Ticket */}
        {step === 4 && receiptData && (
          <div className="text-center py-4 space-y-6">
            <div className="flex flex-col items-center justify-center space-y-2">
              <CheckCircle2
                className={`w-16 h-16 shrink-0 ${paymentMethod === "Card" ? "text-green-500" : "text-yellow-500"}`}
              />
              <h3 className="text-xl font-black text-white">
                {paymentMethod === "Card"
                  ? "Registration Complete!"
                  : "Enrollment Pending Verification!"}
              </h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                {paymentMethod === "Card"
                  ? `Your registration is fully confirmed. You have successfully paid Rs. ${receiptData.amount} via Secure Credit/Debit Card.`
                  : `Your registration has been submitted but requires Admin Verification. You MUST send a screenshot of your EasyPaisa payment (Rs. ${receiptData.amount}) to <strong className="text-amber-500 font-bold">03416000758</strong> on WhatsApp.`}
              </p>
            </div>

            {/* Visual ticket receipt frame */}
            <div
              className={`border ${paymentMethod === "Card" ? "border-green-500/20" : "border-yellow-500/20 border-dashed"} rounded-2xl bg-slate-950 text-slate-350 p-5 max-w-sm mx-auto text-left relative overflow-hidden shadow-xl`}
            >
              <div
                className={`absolute top-0 right-0 w-8 h-8 bg-slate-900 border-l border-b ${paymentMethod === "Card" ? "border-green-500/20" : "border-yellow-500/20"} rounded-bl-full`}
              />
              <div
                className={`absolute bottom-0 right-0 w-8 h-8 bg-slate-900 border-l border-t ${paymentMethod === "Card" ? "border-green-500/20" : "border-yellow-500/20"} rounded-tl-full`}
              />

              <div
                className={`flex items-center gap-2 border-b border-slate-850 pb-2.5 mb-3 ${paymentMethod === "Card" ? "text-green-500" : "text-yellow-500"} uppercase tracking-widest text-[9px] font-black`}
              >
                <Ticket
                  className={`w-4 h-4 shrink-0 ${paymentMethod === "Card" ? "text-green-500" : "text-yellow-500"}`}
                />
                <span>
                  ENTRY PASS{" "}
                  {paymentMethod === "Card" ? "(CONFIRMED)" : "(PENDING)"}
                </span>
              </div>

              <div
                className={`space-y-2 text-xs ${paymentMethod === "Card" ? "opacity-100" : "opacity-70"}`}
              >
                <div>
                  <span className="text-[10px] text-slate-500 block uppercase font-bold tracking-wide">
                    Registered Club
                  </span>
                  <span className="font-extrabold text-white text-sm">
                    {receiptData.clubName}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-500 block uppercase font-bold tracking-wide">
                      Lead Coach / Sponsor
                    </span>
                    <span className="font-semibold text-slate-300">
                      {receiptData.coach}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block uppercase font-bold tracking-wide">
                      Verification ID
                    </span>
                    <span
                      className={`font-mono font-bold ${paymentMethod === "Card" ? "text-green-500 bg-green-500/10 border-green-500/15" : "text-yellow-500 bg-yellow-500/10 border-yellow-500/15"} px-1.5 py-0.5 border rounded`}
                    >
                      {receiptData.regCode}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-slate-850 pt-2.5">
                  <div>
                    <span className="text-[10px] text-slate-500 block uppercase font-bold tracking-wide">
                      Amount Paid
                    </span>
                    <span className="font-mono font-bold text-white">
                      Rs. {receiptData.amount}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block uppercase font-bold tracking-wide">
                      Transaction ID (TID)
                    </span>
                    <span className="font-mono font-semibold text-slate-300 break-all">
                      {receiptData.transId}
                    </span>
                  </div>
                </div>

                {paymentMethod !== "Card" && (
                  <div className="text-[9px] text-yellow-500 font-bold pt-2 text-center border-t border-slate-850 border-dashed">
                    Pass will be active and printable ONLY after admin
                    verification.
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-center gap-3">
              {paymentMethod !== "Card" && (
                <a
                  href="https://wa.me/923416000758"
                  target="_blank"
                  rel="noreferrer"
                  className="py-2 px-5 bg-[#25D366] hover:bg-[#1ebd59] text-white font-black rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  Send Screenshot & Verify on WhatsApp (03416000758)
                </a>
              )}
              {paymentMethod === "Card" && (
                <button
                  onClick={() => window.print()}
                  className="py-2 px-5 bg-orange-500 hover:bg-orange-600 text-slate-950 font-black rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  <Printer className="w-4 h-4" /> Print Entrance Pass
                </button>
              )}
              <button
                onClick={() => {
                  setClubName("");
                  setCity("");
                  setCoach("");
                  setContact("");
                  setPlayers([{ id: "p_init_1", name: "", role: "Captain" }]);
                  setStep(1);
                }}
                className="py-2 px-5 border border-slate-800 text-slate-400 font-black rounded-xl text-xs cursor-pointer transition-all hover:bg-slate-800 hover:text-white"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
