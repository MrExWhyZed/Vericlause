"use client";

import * as React from "react";
import { UploadCloud, X, File as FileIcon, CheckCircle2, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

export interface UploadedFile {
  id: string;
  file: File;
  progress: number; // 0-100
  status: "uploading" | "completed" | "error";
}

interface FileUploadCardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "onDrag" | "onDragEnd" | "onDragEnter" | "onDragLeave" | "onDragOver" | "onDragStart" | "onDrop" | "onAnimationStart"> {
  files?: UploadedFile[];
  onFilesChange?: (files: File[]) => void;
  onFileRemove?: (id: string) => void;
  onClose?: () => void;
}

export const FileUploadCard = React.forwardRef<HTMLDivElement, FileUploadCardProps>(
  ({ className, files = [], onFilesChange, onFileRemove, onClose, ...props }, ref) => {
    const [isDragging, setIsDragging] = React.useState(false);
    const fileInputRef = React.useRef<HTMLInputElement>(null);

    const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);

      const droppedFiles = Array.from(e.dataTransfer.files);
      if (droppedFiles && droppedFiles.length > 0 && onFilesChange) {
        onFilesChange(droppedFiles);
      }
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
      const selectedFiles = Array.from(e.target.files || []);
      if (selectedFiles.length > 0 && onFilesChange) {
        onFilesChange(selectedFiles);
      }
    };

    const triggerFileSelect = () => fileInputRef.current?.click();

    const formatFileSize = (bytes: number) => {
      if (bytes === 0) return "0 KB";
      const k = 1024;
      const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
    };

    const cardVariants = {
      hidden: { opacity: 0, y: 20 },
      visible: { opacity: 1, y: 0 },
    };

    const fileItemVariants = {
      hidden: { opacity: 0, x: -20 },
      visible: { opacity: 1, x: 0 },
    };

    return (
      <motion.div
        ref={ref}
        variants={cardVariants}
        initial="hidden"
        animate="visible"
        transition={{ duration: 0.3 }}
        className={cn(
          "w-full max-w-lg bg-background/80 backdrop-blur-xl rounded-2xl border border-white/10 shadow-2xl overflow-hidden",
          className
        )}
        {...props}
      >
        <div className="p-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 flex items-center justify-center rounded-full bg-primary/10 border border-primary/20">
                <UploadCloud className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-foreground tracking-tight">
                  Upload files
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Select and upload the files of your choice
                </p>
              </div>
            </div>
            {onClose && (
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full w-8 h-8 text-muted-foreground hover:bg-white/10"
                onClick={onClose}
              >
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>

          <div
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            onClick={triggerFileSelect}
            className={cn(
              "mt-6 border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center transition-all duration-300 cursor-pointer group",
              isDragging
                ? "border-primary bg-primary/10 scale-[1.02]"
                : "border-muted-foreground/30 hover:border-primary/50 hover:bg-white/5"
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handleFileSelect}
            />
            <div className="w-12 h-12 mb-4 rounded-full bg-white/5 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
              <UploadCloud className="w-6 h-6 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <p className="font-medium text-foreground">
              Choose a file or drag & drop it here.
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              JPEG, PNG, PDF, and MP4 formats, up to 50 MB.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-6 pointer-events-none bg-background/50 border-white/10 text-foreground"
            >
              Browse File
            </Button>
          </div>
        </div>

        {files.length > 0 && (
          <div className="p-6 border-t border-white/10 bg-black/20">
            <ul className="space-y-4">
              <AnimatePresence>
                {files.map((file) => (
                  <motion.li
                    key={file.id}
                    variants={fileItemVariants}
                    initial="hidden"
                    animate="visible"
                    exit="hidden"
                    layout
                    className="flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-4 w-full pr-4">
                      <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-white/5 border border-white/10 text-xs font-bold text-muted-foreground">
                        {file.file.type.split("/")[1]?.toUpperCase().substring(0, 3) || "FILE"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-center mb-1">
                          <p className="text-sm font-medium text-foreground truncate max-w-[150px] sm:max-w-[200px]">
                            {file.file.name}
                          </p>
                          <div className="text-xs text-muted-foreground whitespace-nowrap ml-4">
                            {file.status === "uploading" && (
                              <span>
                                {formatFileSize((file.file.size * file.progress) / 100)} of{" "}
                                {formatFileSize(file.file.size)}
                              </span>
                            )}
                            {file.status === "completed" && (
                              <span className="text-green-400">Completed</span>
                            )}
                          </div>
                        </div>
                        {file.status === "uploading" && (
                          <Progress
                            value={file.progress}
                            className="h-1.5 bg-white/10"
                          />
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pl-2">
                      {file.status === "completed" && (
                        <CheckCircle2 className="w-5 h-5 text-green-400" />
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="rounded-full w-8 h-8 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-red-400 hover:bg-red-400/10"
                        onClick={(e) => {
                          e.stopPropagation();
                          onFileRemove?.(file.id);
                        }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </div>
        )}
      </motion.div>
    );
  }
);

FileUploadCard.displayName = "FileUploadCard";
