
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "absence_reports": {
                  Row: {
                    "decided_at": string | null,"decided_by": string | null,"first_day": string,"id": string,"last_day": string,"reason": string,"reported_at": string,"reported_by": string | null,"status": Database["public"]['Enums']["report_status"],"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "decided_at"?: string | null,"decided_by"?: string | null,"first_day": string,"id": string,"last_day": string,"reason": string,"reported_at"?: string,"reported_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"student_id": string
                  }
                  Update: {
                    "decided_at"?: string | null,"decided_by"?: string | null,"first_day"?: string,"id"?: string,"last_day"?: string,"reason"?: string,"reported_at"?: string,"reported_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "absence_reports_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "absence_reports_reported_by_fkey"
      columns: ["reported_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "absence_reports_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"announcement_reads": {
                  Row: {
                    "announcement_id": string,"profile_id": string,"read_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "announcement_id": string,"profile_id": string,"read_at"?: string
                  }
                  Update: {
                    "announcement_id"?: string,"profile_id"?: string,"read_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "announcement_reads_announcement_id_fkey"
      columns: ["announcement_id"]
isOneToOne: false
      referencedRelation: "announcements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcement_reads_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"announcements": {
                  Row: {
                    "class_ids": (string)[] | null,"id": string,"posted_at": string,"posted_on": string,"text": string
                  }
                  ComputedFields: never
                  Insert: {
                    "class_ids"?: (string)[] | null,"id": string,"posted_at"?: string,"posted_on"?: string,"text": string
                  }
                  Update: {
                    "class_ids"?: (string)[] | null,"id"?: string,"posted_at"?: string,"posted_on"?: string,"text"?: string
                  }
                  Relationships: [
                    
                  ]
                },"attendance": {
                  Row: {
                    "arrived_at": string | null,"day": string,"marked_at": string,"marked_by": string | null,"status": Database["public"]['Enums']["attendance_status"],"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "arrived_at"?: string | null,"day": string,"marked_at"?: string,"marked_by"?: string | null,"status": Database["public"]['Enums']["attendance_status"],"student_id": string
                  }
                  Update: {
                    "arrived_at"?: string | null,"day"?: string,"marked_at"?: string,"marked_by"?: string | null,"status"?: Database["public"]['Enums']["attendance_status"],"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_marked_by_fkey"
      columns: ["marked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"class_teachers": {
                  Row: {
                    "class_id": string,"teacher_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "class_id": string,"teacher_id": string
                  }
                  Update: {
                    "class_id"?: string,"teacher_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "class_teachers_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "class_teachers_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["profile_id"]
    }
                  ]
                },"classes": {
                  Row: {
                    "id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name": string
                  }
                  Update: {
                    "id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"course_students": {
                  Row: {
                    "course_id": string,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"student_id": string
                  }
                  Update: {
                    "course_id"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "course_students_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "course_students_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"courses": {
                  Row: {
                    "id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name": string
                  }
                  Update: {
                    "id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"earlier_days": {
                  Row: {
                    "days": (number)[] | null,"is_first": boolean,"student_id": string,"until": string
                  }
                  ComputedFields: never
                  Insert: {
                    "days"?: (number)[] | null,"is_first"?: boolean,"student_id": string,"until": string
                  }
                  Update: {
                    "days"?: (number)[] | null,"is_first"?: boolean,"student_id"?: string,"until"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "earlier_days_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"finished_juz": {
                  Row: {
                    "finished_on": string,"juz": number,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "finished_on": string,"juz": number,"student_id": string
                  }
                  Update: {
                    "finished_on"?: string,"juz"?: number,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "finished_juz_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"grades": {
                  Row: {
                    "course_id": string,"day": string,"grade": number | null,"id": string,"missing_work": number | null,"percent_complete": number | null,"recorded_by": string | null,"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"day"?: string,"grade"?: number | null,"id"?: string,"missing_work"?: number | null,"percent_complete"?: number | null,"recorded_by"?: string | null,"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "course_id"?: string,"day"?: string,"grade"?: number | null,"id"?: string,"missing_work"?: number | null,"percent_complete"?: number | null,"recorded_by"?: string | null,"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "grades_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "grades_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "grades_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"guardians": {
                  Row: {
                    "profile_id": string,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "profile_id": string,"student_id": string
                  }
                  Update: {
                    "profile_id"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "guardians_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "guardians_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "after_correction": boolean,"announcement_id": string | null,"attempts": number,"body": string,"changed_at": string,"day": string | null,"id": number,"kind": Database["public"]['Enums']["message_kind"],"last_error": string | null,"profile_id": string,"report_id": string | null,"send_after": string,"sent_at": string | null,"student_id": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "after_correction"?: boolean,"announcement_id"?: string | null,"attempts"?: number,"body": string,"changed_at"?: string,"day"?: string | null,"id"?: never,"kind": Database["public"]['Enums']["message_kind"],"last_error"?: string | null,"profile_id": string,"report_id"?: string | null,"send_after"?: string,"sent_at"?: string | null,"student_id"?: string | null,"title": string
                  }
                  Update: {
                    "after_correction"?: boolean,"announcement_id"?: string | null,"attempts"?: number,"body"?: string,"changed_at"?: string,"day"?: string | null,"id"?: never,"kind"?: Database["public"]['Enums']["message_kind"],"last_error"?: string | null,"profile_id"?: string,"report_id"?: string | null,"send_after"?: string,"sent_at"?: string | null,"student_id"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_announcement_id_fkey"
      columns: ["announcement_id"]
isOneToOne: false
      referencedRelation: "announcements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_report_id_fkey"
      columns: ["report_id"]
isOneToOne: false
      referencedRelation: "absence_reports"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"next_portions": {
                  Row: {
                    "due_on": string | null,"end_ayah": number | null,"end_surah": number | null,"is_repeat": boolean,"juz": number | null,"kind": Database["public"]['Enums']["recitation_kind"],"page_from": number | null,"page_to": number | null,"quarters": (number)[] | null,"slot": number,"start_ayah": number | null,"start_surah": number | null,"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "due_on"?: string | null,"end_ayah"?: number | null,"end_surah"?: number | null,"is_repeat"?: boolean,"juz"?: number | null,"kind": Database["public"]['Enums']["recitation_kind"],"page_from"?: number | null,"page_to"?: number | null,"quarters"?: (number)[] | null,"slot"?: number,"start_ayah"?: number | null,"start_surah"?: number | null,"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "due_on"?: string | null,"end_ayah"?: number | null,"end_surah"?: number | null,"is_repeat"?: boolean,"juz"?: number | null,"kind"?: Database["public"]['Enums']["recitation_kind"],"page_from"?: number | null,"page_to"?: number | null,"quarters"?: (number)[] | null,"slot"?: number,"start_ayah"?: number | null,"start_surah"?: number | null,"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "next_portions_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string | null,"full_name": string,"id": string,"phone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"full_name": string,"id": string,"phone"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string,"id"?: string,"phone"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"push_tickets": {
                  Row: {
                    "created_at": string,"id": string,"message_id": number | null,"phone_id": string,"profile_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"message_id"?: number | null,"phone_id": string,"profile_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"message_id"?: number | null,"phone_id"?: string,"profile_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_tickets_message_id_fkey"
      columns: ["message_id"]
isOneToOne: false
      referencedRelation: "messages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "push_tickets_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"push_tokens": {
                  Row: {
                    "id": string,"profile_id": string,"token": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"profile_id": string,"token": string,"updated_at"?: string
                  }
                  Update: {
                    "id"?: string,"profile_id"?: string,"token"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_tokens_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"recitation_mistakes": {
                  Row: {
                    "mistakes": number,"recitation_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "mistakes": number,"recitation_id": string
                  }
                  Update: {
                    "mistakes"?: number,"recitation_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recitation_mistakes_recitation_id_fkey"
      columns: ["recitation_id"]
isOneToOne: true
      referencedRelation: "recitations"
      referencedColumns: ["id"]
    }
                  ]
                },"recitations": {
                  Row: {
                    "created_at": string,"day": string,"end_ayah": number | null,"end_surah": number | null,"ends_partway": boolean,"id": string,"juz": number | null,"kind": Database["public"]['Enums']["recitation_kind"],"lines": number | null,"note": string | null,"page_from": number | null,"page_to": number | null,"quarters": (number)[] | null,"recorded_by": string | null,"result": Database["public"]['Enums']["recitation_result"],"slot": number,"start_ayah": number | null,"start_surah": number | null,"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"day": string,"end_ayah"?: number | null,"end_surah"?: number | null,"ends_partway"?: boolean,"id"?: string,"juz"?: number | null,"kind": Database["public"]['Enums']["recitation_kind"],"lines"?: number | null,"note"?: string | null,"page_from"?: number | null,"page_to"?: number | null,"quarters"?: (number)[] | null,"recorded_by"?: string | null,"result": Database["public"]['Enums']["recitation_result"],"slot"?: number,"start_ayah"?: number | null,"start_surah"?: number | null,"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"day"?: string,"end_ayah"?: number | null,"end_surah"?: number | null,"ends_partway"?: boolean,"id"?: string,"juz"?: number | null,"kind"?: Database["public"]['Enums']["recitation_kind"],"lines"?: number | null,"note"?: string | null,"page_from"?: number | null,"page_to"?: number | null,"quarters"?: (number)[] | null,"recorded_by"?: string | null,"result"?: Database["public"]['Enums']["recitation_result"],"slot"?: number,"start_ayah"?: number | null,"start_surah"?: number | null,"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recitations_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recitations_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"schedules": {
                  Row: {
                    "days": (number)[],"id": string,"name": string,"starts_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "days": (number)[],"id"?: string,"name": string,"starts_at": string
                  }
                  Update: {
                    "days"?: (number)[],"id"?: string,"name"?: string,"starts_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"school_breaks": {
                  Row: {
                    "ends_on": string,"id": string,"name": string,"starts_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ends_on": string,"id"?: string,"name": string,"starts_on": string
                  }
                  Update: {
                    "ends_on"?: string,"id"?: string,"name"?: string,"starts_on"?: string
                  }
                  Relationships: [
                    
                  ]
                },"school_settings": {
                  Row: {
                    "absence_alert_minutes": number,"daily_message_at": string,"id": boolean,"keep_messages_days": number,"school_days": (number)[],"school_name": string,"starts_at": string,"study_days_per_year": number,"time_zone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "absence_alert_minutes"?: number,"daily_message_at"?: string,"id"?: boolean,"keep_messages_days"?: number,"school_days"?: (number)[],"school_name": string,"starts_at"?: string,"study_days_per_year"?: number,"time_zone": string
                  }
                  Update: {
                    "absence_alert_minutes"?: number,"daily_message_at"?: string,"id"?: boolean,"keep_messages_days"?: number,"school_days"?: (number)[],"school_name"?: string,"starts_at"?: string,"study_days_per_year"?: number,"time_zone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"staff": {
                  Row: {
                    "display_name": string,"is_active": boolean,"is_admin": boolean,"profile_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "display_name": string,"is_active"?: boolean,"is_admin"?: boolean,"profile_id": string
                  }
                  Update: {
                    "display_name"?: string,"is_active"?: boolean,"is_admin"?: boolean,"profile_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"student_setup": {
                  Row: {
                    "current_juz": number,"lines_per_page": number | null,"print_name": string | null,"student_id": string,"surah_order": string
                  }
                  ComputedFields: never
                  Insert: {
                    "current_juz": number,"lines_per_page"?: number | null,"print_name"?: string | null,"student_id": string,"surah_order"?: string
                  }
                  Update: {
                    "current_juz"?: number,"lines_per_page"?: number | null,"print_name"?: string | null,"student_id"?: string,"surah_order"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_setup_student_id_fkey"
      columns: ["student_id"]
isOneToOne: true
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"students": {
                  Row: {
                    "class_id": string,"created_at": string,"full_name": string,"id": string,"left_on": string | null,"schedule_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "class_id": string,"created_at"?: string,"full_name": string,"id"?: string,"left_on"?: string | null,"schedule_id"?: string | null
                  }
                  Update: {
                    "class_id"?: string,"created_at"?: string,"full_name"?: string,"id"?: string,"left_on"?: string | null,"schedule_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "students_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "students_schedule_id_fkey"
      columns: ["schedule_id"]
isOneToOne: false
      referencedRelation: "schedules"
      referencedColumns: ["id"]
    }
                  ]
                },"text_agreements": {
                  Row: {
                    "agreed_on": string,"confirmed_at": string | null,"ended_at": string | null,"ended_by": string | null,"how": string,"id": string,"phone": string,"profile_id": string,"recorded_at": string,"recorded_by": string | null,"wording": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agreed_on": string,"confirmed_at"?: string | null,"ended_at"?: string | null,"ended_by"?: string | null,"how": string,"id": string,"phone": string,"profile_id": string,"recorded_at"?: string,"recorded_by"?: string | null,"wording": string
                  }
                  Update: {
                    "agreed_on"?: string,"confirmed_at"?: string | null,"ended_at"?: string | null,"ended_by"?: string | null,"how"?: string,"id"?: string,"phone"?: string,"profile_id"?: string,"recorded_at"?: string,"recorded_by"?: string | null,"wording"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "text_agreements_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "text_agreements_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "text_agreements_wording_fkey"
      columns: ["wording"]
isOneToOne: false
      referencedRelation: "text_wordings"
      referencedColumns: ["version"]
    }
                  ]
                },"text_stops": {
                  Row: {
                    "phone": string,"started_at": string | null,"stopped_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "phone": string,"started_at"?: string | null,"stopped_at"?: string
                  }
                  Update: {
                    "phone"?: string,"started_at"?: string | null,"stopped_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"text_wordings": {
                  Row: {
                    "added_at": string,"version": string,"words": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"version": string,"words": string
                  }
                  Update: {
                    "added_at"?: string,"version"?: string,"words"?: string
                  }
                  Relationships: [
                    
                  ]
                },"texts": {
                  Row: {
                    "agreement_id": string,"attempts": number,"changed_at": string,"day": string | null,"id": number,"kind": string,"last_error": string | null,"message_id": number | null,"queued_at": string,"send_after": string,"sent_at": string | null,"sid": string | null,"student_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "agreement_id": string,"attempts"?: number,"changed_at"?: string,"day"?: string | null,"id"?: never,"kind": string,"last_error"?: string | null,"message_id"?: number | null,"queued_at"?: string,"send_after"?: string,"sent_at"?: string | null,"sid"?: string | null,"student_id"?: string | null
                  }
                  Update: {
                    "agreement_id"?: string,"attempts"?: number,"changed_at"?: string,"day"?: string | null,"id"?: never,"kind"?: string,"last_error"?: string | null,"message_id"?: number | null,"queued_at"?: string,"send_after"?: string,"sent_at"?: string | null,"sid"?: string | null,"student_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "texts_agreement_id_fkey"
      columns: ["agreement_id"]
isOneToOne: false
      referencedRelation: "text_agreements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "texts_message_id_fkey"
      columns: ["message_id"]
isOneToOne: true
      referencedRelation: "messages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "texts_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"times_away": {
                  Row: {
                    "back_on": string,"left_on": string,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "back_on": string,"left_on": string,"student_id": string
                  }
                  Update: {
                    "back_on"?: string,"left_on"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "times_away_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "announcements_to_send":
{ Args: { "p_ids": (number)[] }; Returns: number[]
                           },
"check_session":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"claim_due_messages":
{ Args: { "p_limit"?: number }; Returns: {
              "after_correction": boolean,
"announcement_id": string | null,
"attempts": number,
"body": string,
"changed_at": string,
"day": string | null,
"id": number,
"kind": Database["public"]['Enums']["message_kind"],
"last_error": string | null,
"profile_id": string,
"report_id": string | null,
"send_after": string,
"sent_at": string | null,
"student_id": string | null,
"title": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "messages"
        isOneToOne: false
        isSetofReturn: true
      } },
"claim_due_texts":
{ Args: { "p_limit"?: number,"p_now"?: string }; Returns: {
              "attempts": number,"body": string,"id": number,"kind": string,"phone": string,"queued_at": string,"school_name": string,"title": string
            }[]
                           },
"class_progress":
{ Args: Record<PropertyKey, never>; Returns: {
              "class": string,"class_id": string,"no_attendance": number,"no_lesson": (string)[],"teachers": (string)[]
            }[]
                           },
"clean_up_is_late":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"confirm_again":
{ Args: { "p_id": string }; Returns: undefined
                           },
"decide_absence":
{ Args: { "p_from": Database["public"]['Enums']["report_status"],"p_id": string,"p_to": Database["public"]['Enums']["report_status"] }; Returns: undefined
                           },
"delete_grade":
{ Args: { "p_grade_id": string,"p_student_id": string }; Returns: undefined
                           },
"delete_recitation":
{ Args: { "p_put_back"?: Json,"p_recitation_id": string,"p_student_id": string }; Returns: undefined
                           },
"early_warnings":
{ Args: Record<PropertyKey, never>; Returns: {
              "fails": (Database["public"]['Enums']["recitation_kind"])[],"last_sabaq": string,"no_sabaq": number,"student_id": string,"unheard": (number)[]
            }[]
                           },
"end_text_agreement":
{ Args: { "p_id": string }; Returns: undefined
                           },
"hand_over_to_texts":
{ Args: { "p_ids": (number)[] }; Returns: number
                           },
"juz_heard":
{ Args: { "p_class_id": string,"p_day": string,"p_student_id"?: string }; Returns: {
              "heard": Json,"student_id": string
            }[]
                           },
"low_grades":
{ Args: Record<PropertyKey, never>; Returns: {
              "course": string,"course_id": string,"day": string,"grade": number,"student_id": string
            }[]
                           },
"my_announcements":
{ Args: Record<PropertyKey, never>; Returns: {
              "classes": (string)[],"id": string,"is_new": boolean,"posted_on": string,"text": string
            }[]
                           },
"read_announcement":
{ Args: { "p_id": string }; Returns: undefined
                           },
"record_text_agreement":
{ Args: { "p_agreed_on": string,"p_how": string,"p_id": string,"p_phone": string,"p_profile_id": string,"p_wording": string }; Returns: undefined
                           },
"register_push_token":
{ Args: { "p_token": string }; Returns: undefined
                           },
"remove_push_token":
{ Args: { "p_token": string }; Returns: undefined
                           },
"report_absence":
{ Args: { "p_first_day": string,"p_id": string,"p_last_day": string,"p_reason": string,"p_student_id": string }; Returns: undefined
                           },
"save_grade":
{ Args: { "p_changes": Json,"p_course_id": string,"p_save_id": string,"p_student_id": string }; Returns: undefined
                           },
"save_recitation":
{ Args: { "p_day": string,"p_kind": Database["public"]['Enums']["recitation_kind"],"p_mistakes": number,"p_next"?: Json,"p_note"?: string,"p_portion": Json,"p_result": Database["public"]['Enums']["recitation_result"],"p_save_id"?: string,"p_slot": number,"p_student_id": string }; Returns: string
                           },
"server_time":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"take_back_absence":
{ Args: { "p_id": string }; Returns: undefined
                           },
"text_accepted":
{ Args: { "p_id": number,"p_sid": string }; Returns: undefined
                           },
"text_outcome":
{ Args: { "p_arrived": boolean,"p_id": number,"p_sid": string,"p_why"?: string }; Returns: undefined
                           },
"text_refused":
{ Args: { "p_final": boolean,"p_id": number,"p_why": string }; Returns: undefined
                           },
"text_reply":
{ Args: { "p_phone": string,"p_word": string }; Returns: {
              "contact": string,"school_name": string
            }[]
                           },
"text_status":
{ Args: { "p_profile_id": string }; Returns: {
              "agreed_on": string,"agreement_id": string,"confirmation": string,"ended_at": string,"ended_by": string,"how": string,"is_on": boolean,"stopped_at": string,"wording": string
            }[]
                           },
"who_comes":
{ Args: { "p_class_id": string,"p_day": string }; Returns: {
              "comes": string,"starts_at": string,"student_id": string
            }[]
                           }
          }
          Enums: {
            "attendance_status": "present"|"late"|"absent"|"excused","message_kind": "daily_record"|"absence_review"|"absence"|"absence_correction"|"absence_report"|"absence_decision"|"announcement","recitation_kind": "sabaq"|"sabaq_para"|"dhor"|"juz_test","recitation_result": "good"|"mistakes"|"fail","report_status": "waiting"|"excused"|"not_excused"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "attendance_status": ["present", "late", "absent", "excused"],"message_kind": ["daily_record", "absence_review", "absence", "absence_correction", "absence_report", "absence_decision", "announcement"],"recitation_kind": ["sabaq", "sabaq_para", "dhor", "juz_test"],"recitation_result": ["good", "mistakes", "fail"],"report_status": ["waiting", "excused", "not_excused"]
          }
        }
} as const
