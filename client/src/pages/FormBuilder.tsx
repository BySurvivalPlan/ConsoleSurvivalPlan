import { useState, useEffect } from "react";
import { ArrowLeft, Plus, Edit, Trash2, MoveUp, MoveDown, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/lib/i18n";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Form, Question, InsertQuestion } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocation, useParams } from "wouter";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";

const QUESTION_TYPES = [
  { value: "text", labelEn: "Text Input", labelAr: "إدخال نص" },
  { value: "multiline", labelEn: "Multiline Text", labelAr: "نص متعدد الأسطر" },
  { value: "number", labelEn: "Number", labelAr: "رقم" },
  { value: "integer", labelEn: "Integer", labelAr: "رقم صحيح" },
  { value: "date", labelEn: "Date", labelAr: "تاريخ" },
  { value: "singleChoice", labelEn: "Single Choice", labelAr: "اختيار واحد" },
  { value: "multiChoice", labelEn: "Multiple Choice", labelAr: "اختيار متعدد" },
  { value: "table", labelEn: "Table", labelAr: "جدول" },
];

export default function FormBuilder() {
  const { id: formId } = useParams();
  const { t, language } = useTranslation();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [questionData, setQuestionData] = useState<Partial<InsertQuestion>>({
    formId: formId || "",
    labelAr: "",
    labelEn: "",
    type: "text",
    required: false,
    options: "",
    tableColumns: "",
    noteAr: "",
    noteEn: "",
    orderIndex: 0,
  });
  const [optionsArray, setOptionsArray] = useState<string[]>([""]);
  const [tableColumnsArray, setTableColumnsArray] = useState<{labelEn: string, labelAr: string}[]>([{labelEn: "", labelAr: ""}]);

  const { data: form } = useQuery<Form>({
    queryKey: ["/api/forms", formId],
    enabled: !!formId,
  });

  const { data: questions, isLoading } = useQuery<Question[]>({
    queryKey: ["/api/forms", formId, "questions"],
    enabled: !!formId,
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertQuestion) => {
      await apiRequest("POST", "/api/questions", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forms", formId, "questions"] });
      toast({
        title: t('success'),
        description: language === 'ar' ? "تم إضافة السؤال بنجاح" : "Question added successfully",
      });
      setIsDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({
        title: t('error'),
        description: language === 'ar' ? "فشل في إضافة السؤال" : "Failed to add question",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsertQuestion> }) => {
      await apiRequest("PUT", `/api/questions/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forms", formId, "questions"] });
      toast({
        title: t('success'),
        description: language === 'ar' ? "تم تحديث السؤال بنجاح" : "Question updated successfully",
      });
      setIsDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({
        title: t('error'),
        description: language === 'ar' ? "فشل في تحديث السؤال" : "Failed to update question",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/questions/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forms", formId, "questions"] });
      toast({
        title: t('success'),
        description: language === 'ar' ? "تم حذف السؤال بنجاح" : "Question deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: t('error'),
        description: language === 'ar' ? "فشل في حذف السؤال" : "Failed to delete question",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setQuestionData({
      formId: formId || "",
      labelAr: "",
      labelEn: "",
      type: "text",
      required: false,
      options: "",
      tableColumns: "",
      noteAr: "",
      noteEn: "",
      orderIndex: (questions?.length || 0),
    });
    setOptionsArray([""]);
    setTableColumnsArray([{labelEn: "", labelAr: ""}]);
    setEditingQuestion(null);
  };

  const handleAddQuestion = () => {
    resetForm();
    setQuestionData(prev => ({
      ...prev,
      orderIndex: questions?.length || 0,
    }));
    setIsDialogOpen(true);
  };

  const handleEditQuestion = (question: Question) => {
    setEditingQuestion(question);
    setQuestionData({
      formId: question.formId,
      labelAr: question.labelAr,
      labelEn: question.labelEn,
      type: question.type,
      required: question.required,
      options: question.options || "",
      tableColumns: question.tableColumns || "",
      noteAr: question.noteAr || "",
      noteEn: question.noteEn || "",
      orderIndex: question.orderIndex,
    });
    
    // Parse options if it's a choice type
    if (question.options && (question.type === "singleChoice" || question.type === "multiChoice")) {
      try {
        const parsed = JSON.parse(question.options);
        setOptionsArray(Array.isArray(parsed) ? parsed : [""]);
      } catch {
        setOptionsArray([""]);
      }
    }
    
    // Parse table columns if it's a table type
    if (question.tableColumns && question.type === "table") {
      try {
        const parsed = JSON.parse(question.tableColumns);
        setTableColumnsArray(Array.isArray(parsed) ? parsed : [{labelEn: "", labelAr: ""}]);
      } catch {
        setTableColumnsArray([{labelEn: "", labelAr: ""}]);
      }
    }
    
    setIsDialogOpen(true);
  };

  const handleDeleteQuestion = (questionId: string) => {
    if (confirm(t('are_you_sure'))) {
      deleteMutation.mutate(questionId);
    }
  };

  const handleSaveQuestion = () => {
    const dataToSave = { ...questionData };
    
    // Serialize options for choice types
    if (questionData.type === "singleChoice" || questionData.type === "multiChoice") {
      const validOptions = optionsArray.filter(opt => opt.trim() !== "");
      dataToSave.options = JSON.stringify(validOptions);
    } else {
      dataToSave.options = "";
    }
    
    // Serialize table columns for table type
    if (questionData.type === "table") {
      const validColumns = tableColumnsArray.filter(col => col.labelEn.trim() !== "" || col.labelAr.trim() !== "");
      dataToSave.tableColumns = JSON.stringify(validColumns);
    } else {
      dataToSave.tableColumns = "";
    }

    dataToSave.noteAr = questionData.noteAr?.trim() || null;
    dataToSave.noteEn = questionData.noteEn?.trim() || null;
    
    if (editingQuestion) {
      updateMutation.mutate({ id: editingQuestion.id, data: dataToSave });
    } else {
      createMutation.mutate(dataToSave as InsertQuestion);
    }
  };

  const handleMoveQuestion = async (question: Question, direction: "up" | "down") => {
    if (!questions) return;
    
    const currentIndex = questions.findIndex(q => q.id === question.id);
    if (currentIndex === -1) return;
    
    const newIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (newIndex < 0 || newIndex >= questions.length) return;
    
    const otherQuestion = questions[newIndex];
    
    // Swap order indices
    await updateMutation.mutateAsync({
      id: question.id,
      data: { orderIndex: otherQuestion.orderIndex },
    });
    
    await updateMutation.mutateAsync({
      id: otherQuestion.id,
      data: { orderIndex: question.orderIndex },
    });
  };

  const addOption = () => {
    setOptionsArray([...optionsArray, ""]);
  };

  const removeOption = (index: number) => {
    setOptionsArray(optionsArray.filter((_, i) => i !== index));
  };

  const updateOption = (index: number, value: string) => {
    const newOptions = [...optionsArray];
    newOptions[index] = value;
    setOptionsArray(newOptions);
  };

  const addTableColumn = () => {
    setTableColumnsArray([...tableColumnsArray, {labelEn: "", labelAr: ""}]);
  };

  const removeTableColumn = (index: number) => {
    setTableColumnsArray(tableColumnsArray.filter((_, i) => i !== index));
  };

  const updateTableColumn = (index: number, field: "labelEn" | "labelAr", value: string) => {
    const newColumns = [...tableColumnsArray];
    newColumns[index][field] = value;
    setTableColumnsArray(newColumns);
  };

  const sortedQuestions = questions?.sort((a, b) => a.orderIndex - b.orderIndex);

  const getQuestionTypeLabel = (type: string) => {
    const questionType = QUESTION_TYPES.find(qt => qt.value === type);
    return questionType ? (language === 'ar' ? questionType.labelAr : questionType.labelEn) : type;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button 
          variant="outline" 
          size="sm" 
          onClick={() => setLocation("/forms")}
          data-testid="button-back-to-forms"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {language === 'ar' ? "العودة للنماذج" : "Back to Forms"}
        </Button>
      </div>

      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-foreground">
          {form ? (language === 'ar' ? form.nameAr : form.nameEn) : (language === 'ar' ? "محرر النموذج" : "Form Editor")}
        </h1>
        <Button onClick={handleAddQuestion} data-testid="button-add-question" size="lg">
          <Plus className="h-4 w-4 mr-2" />
          {t('add_question')}
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {sortedQuestions && sortedQuestions.length > 0 ? (
            sortedQuestions.map((question, index) => (
              <Card key={question.id} className="hover-elevate" data-testid={`card-question-${question.id}`}>
                <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="secondary">{getQuestionTypeLabel(question.type)}</Badge>
                      {question.required && (
                        <Badge variant="destructive">
                          {language === 'ar' ? "مطلوب" : "Required"}
                        </Badge>
                      )}
                      {(question.noteAr || question.noteEn) && (
                        <Badge variant="outline">
                          {language === 'ar' ? "تلميح" : "Hint"}
                        </Badge>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {language === 'ar' ? `الترتيب: ${question.orderIndex + 1}` : `Order: ${question.orderIndex + 1}`}
                      </span>
                    </div>
                    <CardTitle className="text-lg">
                      {language === 'ar' ? question.labelAr : question.labelEn}
                    </CardTitle>
                    {(language === 'ar' ? question.noteAr : question.noteEn) && (
                      <p className="text-sm text-muted-foreground mt-1">
                        {language === 'ar' ? question.noteAr : question.noteEn}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => handleMoveQuestion(question, "up")}
                      disabled={index === 0}
                      data-testid={`button-move-up-${question.id}`}
                    >
                      <MoveUp className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => handleMoveQuestion(question, "down")}
                      disabled={index === sortedQuestions.length - 1}
                      data-testid={`button-move-down-${question.id}`}
                    >
                      <MoveDown className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => handleEditQuestion(question)}
                      data-testid={`button-edit-${question.id}`}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => handleDeleteQuestion(question.id)}
                      data-testid={`button-delete-${question.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {(question.type === "singleChoice" || question.type === "multiChoice") && question.options && (
                    <div className="text-sm text-muted-foreground">
                      <p className="font-medium mb-1">
                        {language === 'ar' ? "الخيارات:" : "Options:"}
                      </p>
                      <ul className="list-disc list-inside">
                        {JSON.parse(question.options).map((option: string, i: number) => (
                          <li key={i}>{option}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {question.type === "table" && question.tableColumns && (
                    <div className="text-sm text-muted-foreground">
                      <p className="font-medium mb-1">
                        {language === 'ar' ? "أعمدة الجدول:" : "Table Columns:"}
                      </p>
                      <ul className="list-disc list-inside">
                        {JSON.parse(question.tableColumns).map((col: any, i: number) => (
                          <li key={i}>{language === 'ar' ? col.labelAr : col.labelEn}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                {language === 'ar' ? "لا توجد أسئلة. انقر فوق 'إضافة سؤال' للبدء" : "No questions yet. Click 'Add Question' to get started"}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingQuestion 
                ? (language === 'ar' ? "تعديل السؤال" : "Edit Question")
                : (language === 'ar' ? "إضافة سؤال جديد" : "Add New Question")}
            </DialogTitle>
            <DialogDescription>
              {language === 'ar' 
                ? "أدخل تفاصيل السؤال بالعربية والإنجليزية" 
                : "Enter question details in both Arabic and English"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="type">
                {language === 'ar' ? "نوع السؤال" : "Question Type"}
              </Label>
              <Select
                value={questionData.type || "text"}
                onValueChange={(value) => setQuestionData({ ...questionData, type: value })}
              >
                <SelectTrigger id="type" data-testid="select-question-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {QUESTION_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {language === 'ar' ? type.labelAr : type.labelEn}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="labelEn">
                  {language === 'ar' ? "نص السؤال (بالإنجليزية)" : "Question Text (English)"}
                </Label>
                <Input
                  id="labelEn"
                  value={questionData.labelEn || ""}
                  onChange={(e) => setQuestionData({ ...questionData, labelEn: e.target.value })}
                  placeholder="Question text in English"
                  data-testid="input-question-label-en"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="labelAr">
                  {language === 'ar' ? "نص السؤال (بالعربية)" : "Question Text (Arabic)"}
                </Label>
                <Input
                  id="labelAr"
                  value={questionData.labelAr || ""}
                  onChange={(e) => setQuestionData({ ...questionData, labelAr: e.target.value })}
                  placeholder="نص السؤال بالعربية"
                  dir="rtl"
                  data-testid="input-question-label-ar"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="noteEn">
                  {language === 'ar' ? "تلميح (بالإنجليزية، اختياري)" : "Hint (English, optional)"}
                </Label>
                <Textarea
                  id="noteEn"
                  value={questionData.noteEn || ""}
                  onChange={(e) => setQuestionData({ ...questionData, noteEn: e.target.value })}
                  placeholder="Shown under the question for the technician"
                  data-testid="input-question-note-en"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="noteAr">
                  {language === 'ar' ? "تلميح (بالعربية، اختياري)" : "Hint (Arabic, optional)"}
                </Label>
                <Textarea
                  id="noteAr"
                  value={questionData.noteAr || ""}
                  onChange={(e) => setQuestionData({ ...questionData, noteAr: e.target.value })}
                  placeholder="يظهر تحت السؤال للفني"
                  dir="rtl"
                  data-testid="input-question-note-ar"
                />
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="required"
                checked={questionData.required || false}
                onCheckedChange={(checked) => setQuestionData({ ...questionData, required: checked as boolean })}
                data-testid="checkbox-required"
              />
              <Label htmlFor="required" className="text-sm font-normal cursor-pointer">
                {language === 'ar' ? "حقل مطلوب" : "Required field"}
              </Label>
            </div>

            {(questionData.type === "singleChoice" || questionData.type === "multiChoice") && (
              <div className="space-y-2">
                <Label>
                  {language === 'ar' ? "الخيارات" : "Options"}
                </Label>
                <div className="space-y-2">
                  {optionsArray.map((option, index) => (
                    <div key={index} className="flex gap-2">
                      <Input
                        value={option}
                        onChange={(e) => updateOption(index, e.target.value)}
                        placeholder={language === 'ar' ? `الخيار ${index + 1}` : `Option ${index + 1}`}
                        data-testid={`input-option-${index}`}
                      />
                      {optionsArray.length > 1 && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => removeOption(index)}
                          data-testid={`button-remove-option-${index}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={addOption}
                    data-testid="button-add-option"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    {language === 'ar' ? "إضافة خيار" : "Add Option"}
                  </Button>
                </div>
              </div>
            )}

            {questionData.type === "table" && (
              <div className="space-y-2">
                <Label>
                  {language === 'ar' ? "أعمدة الجدول" : "Table Columns"}
                </Label>
                <div className="space-y-2">
                  {tableColumnsArray.map((column, index) => (
                    <div key={index} className="space-y-2 p-3 border rounded">
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">
                          {language === 'ar' ? `العمود ${index + 1}` : `Column ${index + 1}`}
                        </span>
                        {tableColumnsArray.length > 1 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeTableColumn(index)}
                            data-testid={`button-remove-column-${index}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          value={column.labelEn}
                          onChange={(e) => updateTableColumn(index, "labelEn", e.target.value)}
                          placeholder="Column name (English)"
                          data-testid={`input-column-en-${index}`}
                        />
                        <Input
                          value={column.labelAr}
                          onChange={(e) => updateTableColumn(index, "labelAr", e.target.value)}
                          placeholder="اسم العمود (بالعربية)"
                          dir="rtl"
                          data-testid={`input-column-ar-${index}`}
                        />
                      </div>
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={addTableColumn}
                    data-testid="button-add-column"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    {language === 'ar' ? "إضافة عمود" : "Add Column"}
                  </Button>
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsDialogOpen(false)}
              data-testid="button-cancel"
            >
              {t('cancel')}
            </Button>
            <Button 
              onClick={handleSaveQuestion}
              disabled={createMutation.isPending || updateMutation.isPending}
              data-testid="button-save-question"
            >
              {(createMutation.isPending || updateMutation.isPending) 
                ? (language === 'ar' ? "جاري الحفظ..." : "Saving...") 
                : t('save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
