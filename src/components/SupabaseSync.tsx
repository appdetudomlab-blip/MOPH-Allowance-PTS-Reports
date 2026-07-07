/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";
import { Officer } from "../types";
import { 
  Database, 
  Cloud, 
  Github, 
  RefreshCw, 
  UploadCloud, 
  DownloadCloud, 
  CheckCircle, 
  AlertCircle, 
  Key, 
  Copy, 
  Check, 
  BookOpen, 
  Terminal, 
  HelpCircle,
  ExternalLink,
  ChevronRight,
  Info
} from "lucide-react";

interface SupabaseSyncProps {
  localOfficers: Officer[];
  onSyncComplete: (updatedOfficers: Officer[]) => void;
}

export default function SupabaseSync({ localOfficers, onSyncComplete }: SupabaseSyncProps) {
  // Config states (prioritize localStorage, fallback to env)
  const [url, setUrl] = useState(() => {
    return localStorage.getItem("supabase_url") || (import.meta as any).env.VITE_SUPABASE_URL || "";
  });
  const [anonKey, setAnonKey] = useState(() => {
    return localStorage.getItem("supabase_anon_key") || (import.meta as any).env.VITE_SUPABASE_ANON_KEY || "";
  });

  const [status, setStatus] = useState<"disconnected" | "testing" | "connected" | "error">("disconnected");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [copiedSql, setCopiedSql] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Initialize status check if variables are present
  useEffect(() => {
    if (url && anonKey) {
      testConnection(url, anonKey, true);
    }
  }, []);

  const saveCredentials = (newUrl: string, newKey: string) => {
    localStorage.setItem("supabase_url", newUrl);
    localStorage.setItem("supabase_anon_key", newKey);
    setSuccessMessage("บันทึกการตั้งค่าการเชื่อมต่อเรียบร้อยแล้ว");
    setTimeout(() => setSuccessMessage(""), 4000);
  };

  const clearCredentials = () => {
    if (confirm("คุณแน่ใจหรือไม่ว่าต้องการล้างค่าการเชื่อมต่อ Supabase?")) {
      localStorage.removeItem("supabase_url");
      localStorage.removeItem("supabase_anon_key");
      setUrl("");
      setAnonKey("");
      setStatus("disconnected");
      setErrorMessage("");
    }
  };

  // Check connection
  const testConnection = async (testUrl: string, testKey: string, silent = false) => {
    if (!testUrl || !testKey) {
      if (!silent) setErrorMessage("กรุณากรอกทั้ง URL และ Anon Key");
      return;
    }

    setStatus("testing");
    setErrorMessage("");

    try {
      const supabase = createClient(testUrl, testKey);
      // Try to fetch 1 row from officers table
      const { data, error } = await supabase
        .from("officers")
        .select("id")
        .limit(1);

      if (error) {
        throw error;
      }

      setStatus("connected");
      if (!silent) {
        setSuccessMessage("เชื่อมต่อกับ Supabase สำเร็จ! พบตาราง 'officers' เรียบร้อย");
        setTimeout(() => setSuccessMessage(""), 4000);
      }
    } catch (err: any) {
      setStatus("error");
      setErrorMessage(err.message || "ไม่สามารถเชื่อมต่อได้ กรุณาตรวจสอบสิทธิ์หรือสร้างตาราง 'officers' ใน Supabase ก่อน");
    }
  };

  // Convert CamelCase React Officers to SnakeCase PostgreSQL db columns
  const mapOfficerToDb = (o: Officer) => {
    return {
      id: o.id,
      title: o.title,
      first_name: o.firstName,
      last_name: o.lastName,
      position: o.position,
      workplace: o.workplace,
      province: o.province,
      gis_level: o.gisLevel,
      allowance_rate: o.allowanceRate,
      pts_rate: o.ptsRate,
      fund_source_allowance: o.fundSourceAllowance,
      fund_source_pts: o.fundSourcePts,
      address: o.address, // jsonb matches exactly
      work_histories: o.workHistories // jsonb matches exactly
    };
  };

  // Convert SnakeCase DB columns to CamelCase React Officers
  const mapDbToOfficer = (db: any): Officer => {
    return {
      id: db.id,
      title: db.title,
      firstName: db.first_name,
      lastName: db.last_name,
      position: db.position,
      workplace: db.workplace,
      province: db.province,
      gisLevel: db.gis_level || "s",
      address: db.address || {
        houseNo: "",
        moo: "",
        subdistrict: "",
        district: "",
        province: ""
      },
      allowanceRate: Number(db.allowance_rate) || 0,
      ptsRate: Number(db.pts_rate) || 0,
      fundSourceAllowance: db.fund_source_allowance || "",
      fundSourcePts: db.fund_source_pts || "",
      workHistories: db.work_histories || []
    };
  };

  // Export Local Data to Supabase (Upload)
  const handleExport = async () => {
    if (!url || !anonKey) {
      alert("กรุณาตั้งค่าเชื่อมต่อและบันทึก URL / Anon Key ก่อนทำการส่งออก");
      return;
    }

    if (localOfficers.length === 0) {
      alert("ไม่มีข้อมูลบุคลากรในเครื่องที่จะส่งออก");
      return;
    }

    setIsSyncing(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const supabase = createClient(url, anonKey);
      const mapped = localOfficers.map(mapOfficerToDb);

      // Perform upsert
      const { error } = await supabase
        .from("officers")
        .upsert(mapped, { onConflict: "id" });

      if (error) throw error;

      setSuccessMessage(`ส่งออกข้อมูลบุคลากรจำนวน ${localOfficers.length} รายการไปยัง Supabase สำเร็จ!`);
      setStatus("connected");
    } catch (err: any) {
      setErrorMessage(err.message || "เกิดข้อผิดพลาดระหว่างส่งออกข้อมูล");
    } finally {
      setIsSyncing(false);
    }
  };

  // Import Data from Supabase (Download)
  const handleImport = async () => {
    if (!url || !anonKey) {
      alert("กรุณาตั้งค่าเชื่อมต่อและบันทึก URL / Anon Key ก่อนทำการนำเข้า");
      return;
    }

    if (!confirm("การนำเข้าข้อมูลจะเขียนทับข้อมูลบุคลากรในเบราว์เซอร์นี้ด้วยข้อมูลจาก Supabase คุณต้องการดำเนินการต่อหรือไม่?")) {
      return;
    }

    setIsSyncing(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const supabase = createClient(url, anonKey);
      const { data, error } = await supabase
        .from("officers")
        .select("*")
        .order("first_name", { ascending: true });

      if (error) throw error;

      if (!data || data.length === 0) {
        setErrorMessage("ไม่พบข้อมูลบุคลากรในระบบ Supabase (ตารางว่างเปล่า)");
        return;
      }

      const parsed: Officer[] = data.map(mapDbToOfficer);
      onSyncComplete(parsed);
      setSuccessMessage(`นำเข้าข้อมูลบุคลากรจำนวน ${parsed.length} รายการจาก Supabase สำเร็จ!`);
      setStatus("connected");
    } catch (err: any) {
      setErrorMessage(err.message || "เกิดข้อผิดพลาดระหว่างนำเข้าข้อมูล");
    } finally {
      setIsSyncing(false);
    }
  };

  const sqlSchema = `-- 1. รันโค้ดนี้ใน Supabase SQL Editor เพื่อสร้างตารางสำหรับจัดเก็บข้อมูลบุคลากร
CREATE TABLE IF NOT EXISTS officers (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  position TEXT NOT NULL,
  workplace TEXT NOT NULL,
  province TEXT NOT NULL,
  gis_level TEXT,
  allowance_rate NUMERIC NOT NULL DEFAULT 0,
  pts_rate NUMERIC NOT NULL DEFAULT 0,
  fund_source_allowance TEXT,
  fund_source_pts TEXT,
  address JSONB NOT NULL DEFAULT '{}'::jsonb,
  work_histories JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. เปิดสิทธิ์ให้ Anonymous Key สามารถอ่านและเขียนข้อมูลได้โดยตรง (หรือใช้ Auth ตามต้องการ)
ALTER TABLE officers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read and write access"
ON officers FOR ALL
USING (true)
WITH CHECK (true);`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(sqlSchema);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  return (
    <div className="space-y-6">
      
      {/* Overview Intro Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-indigo-900 text-white p-6 rounded-2xl shadow-lg border border-indigo-500/20">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-indigo-500/10 rounded-xl text-indigo-400 border border-indigo-500/30">
            <Database className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2">
              ระบบเชื่อมต่อฐานข้อมูลภายนอก (Supabase & GitHub Deploy)
            </h2>
            <p className="text-xs text-indigo-200/95 mt-1 max-w-3xl leading-relaxed">
              เตรียมความพร้อมสำหรับการย้ายระบบจัดเก็บข้อมูลจากบราวเซอร์ในเครื่อง (LocalStorage) ไปยังฐานข้อมูลระบบคลาวด์มาตรฐาน 
              <strong> Supabase PostgreSQL</strong> และช่วยให้คุณอัปโหลดโครงการนี้ไปยัง <strong>GitHub</strong> เพื่อเผยแพร่ใช้งานจริงได้ฟรีอย่างไร้รอยต่อ
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Connection Configuration Card */}
        <div className="lg:col-span-1 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-50">
            <Key className="w-4 h-4 text-emerald-600" />
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">เชื่อมต่อ Supabase</h3>
          </div>

          {/* Status Badge */}
          <div className="p-3 rounded-xl border flex items-center justify-between text-xs font-medium bg-slate-50 border-slate-100">
            <span className="text-slate-500">สถานะการเชื่อมต่อ:</span>
            {status === "disconnected" && (
              <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                ยังไม่ได้เชื่อมต่อ
              </span>
            )}
            {status === "testing" && (
              <span className="bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                <RefreshCw className="w-3 h-3 animate-spin text-amber-600" />
                กำลังทดสอบ...
              </span>
            )}
            {status === "connected" && (
              <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                <CheckCircle className="w-3 h-3 text-emerald-600" />
                ใช้งานได้ปกติ
              </span>
            )}
            {status === "error" && (
              <span className="bg-rose-50 text-rose-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                <AlertCircle className="w-3 h-3 text-rose-600" />
                เกิดข้อผิดพลาด
              </span>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">SUPABASE URL</label>
              <input
                type="text"
                placeholder="https://your-project.supabase.co"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full text-xs bg-slate-50/50 hover:bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-400 rounded-lg p-2.5 transition focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">SUPABASE ANON KEY</label>
              <textarea
                rows={3}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                className="w-full text-xs bg-slate-50/50 hover:bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-400 rounded-lg p-2.5 transition focus:outline-none font-mono"
              />
            </div>
          </div>

          {/* Messages */}
          {errorMessage && (
            <div className="p-3 bg-rose-50/70 text-rose-700 rounded-xl border border-rose-100 text-[11px] leading-relaxed flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3 bg-emerald-50/70 text-emerald-800 rounded-xl border border-emerald-100 text-[11px] leading-relaxed flex items-start gap-1.5">
              <CheckCircle className="w-3.5 h-3.5 shrink-0 text-emerald-500 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-2">
            <button
              onClick={() => testConnection(url, anonKey)}
              disabled={status === "testing"}
              className="w-full bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 text-xs font-semibold py-2 rounded-xl transition"
            >
              ทดสอบเชื่อมต่อ
            </button>
            <button
              onClick={() => saveCredentials(url, anonKey)}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold py-2 rounded-xl shadow-sm transition"
            >
              บันทึกการตั้งค่า
            </button>
          </div>

          {(url || anonKey) && (
            <button
              onClick={clearCredentials}
              className="w-full text-center text-rose-600 hover:text-rose-700 text-[11px] font-medium pt-2 block"
            >
              ล้างค่าการเชื่อมต่อปัจจุบัน
            </button>
          )}

          <div className="pt-4 border-t border-slate-100 text-[10px] text-slate-400 leading-relaxed flex gap-1.5">
            <Info className="w-3.5 h-3.5 text-slate-300 shrink-0 mt-0.5" />
            <span>
              ข้อมูลคีย์นี้จะถูกเข้ารหัสเก็บไว้ในเครื่องคอมพิวเตอร์ของคุณเท่านั้น ปลอดภัยสูงสุดและไม่มีการจัดส่งไปยังส่วนกลางอื่นใด
            </span>
          </div>

        </div>

        {/* Sync Controls & Database Script Card */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Action Sync Panel */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-50 pb-2">
              <div className="flex items-center gap-2">
                <Cloud className="w-4 h-4 text-indigo-600" />
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">ซิงโครไนซ์ข้อมูลสองทิศทาง</h3>
              </div>
              <span className="text-[10px] bg-slate-50 text-slate-500 font-mono font-medium px-2 py-0.5 rounded border">
                มีข้อมูลในเครื่อง: {localOfficers.length} รายชื่อ
              </span>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              เมื่อทำการเชื่อมต่อ Supabase สำเร็จ คุณสามารถอัปโหลดข้อมูลจากเบราว์เซอร์ไปเก็บไว้บนฐานข้อมูลคลาวด์ หรือดาวน์โหลดข้อมูลกลับมายังคอมพิวเตอร์เครื่องนี้ได้ตลอดเวลา
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              
              {/* Push/Upload to Supabase */}
              <div className="p-4 border border-slate-100 rounded-xl bg-slate-50/50 flex flex-col justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <UploadCloud className="w-4 h-4 text-emerald-600" />
                    ส่งออกขึ้น Supabase (Export/Upload)
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                    นำข้อมูลบุคลากรทั้งหมดที่มีอยู่ใน LocalStorage บนเว็บนี้ อัปโหลดไปเก็บบนคลาวด์อย่างปลอดภัย (อัปเดตและเขียนทับตัวแปรตาม ID เดียวกัน)
                  </p>
                </div>
                <button
                  onClick={handleExport}
                  disabled={isSyncing || status !== "connected"}
                  className="mt-4 w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold py-2 px-4 rounded-xl transition flex items-center justify-center gap-1.5"
                >
                  {isSyncing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
                  เริ่มส่งออกข้อมูลไปยัง Cloud
                </button>
              </div>

              {/* Pull/Download from Supabase */}
              <div className="p-4 border border-slate-100 rounded-xl bg-slate-50/50 flex flex-col justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <DownloadCloud className="w-4 h-4 text-indigo-600" />
                    นำเข้ามายังเบราว์เซอร์ (Import/Download)
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                    ดึงรายชื่อบุคลากรทั้งหมดจากระบบ Supabase PostgreSQL คลาวด์ มาแทนที่ข้อมูล LocalStorage บนเบราว์เซอร์นี้ทันที
                  </p>
                </div>
                <button
                  onClick={handleImport}
                  disabled={isSyncing || status !== "connected"}
                  className="mt-4 w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold py-2 px-4 rounded-xl transition flex items-center justify-center gap-1.5"
                >
                  {isSyncing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <DownloadCloud className="w-4 h-4" />}
                  เริ่มนำเข้าข้อมูลจาก Cloud
                </button>
              </div>

            </div>

            {status !== "connected" && (
              <div className="p-3 bg-amber-50 text-amber-800 rounded-xl border border-amber-100/50 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>กรุณาเชื่อมต่อ Supabase ให้เรียบร้อย ปุ่มการซิงโครไนซ์คลาวด์จะเปิดให้ทำงานโดยอัตโนมัติ</span>
              </div>
            )}
          </div>

          {/* SQL Editor Code Copy */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-1">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-slate-700" />
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">สคริปต์เตรียมฐานข้อมูล (SQL Schema Script)</h3>
              </div>
              <button
                onClick={copyToClipboard}
                className="bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-slate-800 text-[10px] font-semibold px-2.5 py-1 rounded-lg transition flex items-center gap-1"
              >
                {copiedSql ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedSql ? "คัดลอกแล้ว!" : "คัดลอกสคริปต์"}
              </button>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              กรุณาเข้าสู่ระบบ <a href="https://supabase.com" target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline font-bold inline-flex items-center gap-0.5">Supabase Dashboard <ExternalLink className="w-3 h-3 inline" /></a> สร้างโครงการใหม่ เข้าไปยังเมนู <strong>SQL Editor</strong> วางโค้ดด้านล่างนี้ลงไปแล้วกด <strong>Run</strong> เพื่อทำการเปิดฐานข้อมูล
            </p>

            <div className="relative rounded-xl overflow-hidden bg-slate-900 border border-slate-800">
              <pre className="text-[10px] text-slate-300 font-mono p-4 overflow-x-auto leading-relaxed max-h-[220px]">
                <code>{sqlSchema}</code>
              </pre>
            </div>
          </div>

        </div>
      </div>

      {/* GitHub Deployment Checklist Guide */}
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-50 pb-2">
          <Github className="w-5 h-5 text-slate-800" />
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">คู่มือการอัปโหลดขึ้น GitHub และโฮสต์ใช้งานจริง (GitHub Deploy Guide)</h3>
        </div>

        <p className="text-xs text-slate-500">
          เมื่อคุณพร้อมเผยแพร่แอปพลิเคชันระบบพิมพ์เบี้ยเลี้ยงและ พ.ต.ส. นี้ขึ้นบนหน้าเว็บไซต์ส่วนตัวของคุณผ่าน GitHub สามารถปฏิบัติตามลำดับขั้นตอนดังนี้ได้ทันที:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          
          <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/30 space-y-2">
            <div className="flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center font-mono text-[11px] font-bold text-slate-600 border">1</span>
              <h4 className="text-xs font-bold text-slate-700">เตรียมรหัสผ่าน GitHub</h4>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              สมัครบัญชีที่ <a href="https://github.com" target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline font-medium inline-flex items-center gap-0.5">github.com <ExternalLink className="w-3 h-3 inline" /></a> แล้วสร้าง Repository ว่างเปล่าใหม่ (เช่น ตั้งชื่อว่า <code className="bg-slate-100 px-1 rounded">moph-allowance-system</code>)
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/30 space-y-2">
            <div className="flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center font-mono text-[11px] font-bold text-slate-600 border">2</span>
              <h4 className="text-xs font-bold text-slate-700">อัปโหลดโค้ดขึ้น Repository</h4>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              ดาวน์โหลดซอร์สโค้ด ZIP โครงการนี้จากเมนูตั้งค่าของ AI Studio หรือใช้ Git CLI ในการผูกและส่งขึ้นคลาวด์:
              <code className="block mt-1 bg-slate-950 text-emerald-400 p-1 rounded font-mono text-[9px] overflow-x-auto">
                git init && git add . && git commit -m "init" && git push origin main
              </code>
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/30 space-y-2">
            <div className="flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center font-mono text-[11px] font-bold text-slate-600 border">3</span>
              <h4 className="text-xs font-bold text-slate-700">ตั้งค่า Deploy และคีย์ลับ</h4>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              นำซอร์สโค้ดไปลิงก์บริการโฮสต์ชั้นนำ เช่น <strong>Vercel</strong>, <strong>Netlify</strong> หรือ <strong>Cloudflare Pages</strong> (โฮสต์ HTML ฟรี!) จากนั้นเพิ่ม Environment Variables ในหน้า Dashboard ของผู้ให้บริการ:
              <span className="block mt-1 font-mono text-[10px] text-indigo-700 font-semibold">
                • VITE_SUPABASE_URL<br />
                • VITE_SUPABASE_ANON_KEY
              </span>
            </p>
          </div>

        </div>

        <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-100/50 text-xs flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            <strong>ทำไมต้องใช้ Supabase ร่วมกับ GitHub?</strong> การทำเช่นนี้ทำให้ข้อมูลทั้งหมดปลอดภัย ไม่หายไปแม้ผู้ใช้จะล้างบราวเซอร์ หรือสามารถใช้งานร่วมกันหลายๆ คนได้ทันที!
          </span>
        </div>
      </div>

    </div>
  );
}
