# Image Upload Setup for Pop Messages

## ⚠️ Required Setup (Do This First!)

### Step 1: Create Storage Bucket

1. Go to [Supabase Dashboard](https://app.supabase.com)
2. Select your project: **vmakitec**
3. Click **Storage** in the left sidebar
4. Click **Create a new bucket**
5. **Name:** `pop_messages`
6. **Make it Public:** Toggle ✓ ON
7. Click **Create bucket**

If your bucket already exists under a slightly different name, update `POP_MESSAGES_BUCKET` in `admin.html` to match it. The upload flow will also try `pop_messaged` as a fallback for older setups.

### Step 2: Set Up RLS Policies (Security Rules)

Still in the Storage page, find and click on the `pop_messages` bucket:

1. Click the **Policies** tab
2. Click **New Policy → For queries**

#### Create Policy 1: Public Read
- **Name:** `Public read`
- **Role:** `anon` (check the box)
- **Target roles:** `anon, authenticated`
- **Operation:** SELECT (read)
- **Expression:** Leave empty or click "For full customization" then use `true`
- Click **Save**

#### Create Policy 2: Admin Upload
- **Name:** `Admin upload`
- **Target roles:** `authenticated`
- **Operation:** INSERT (upload)
- **Expression:** Click "For full customization" and paste:
```sql
auth.jwt() ->> 'email' IN (SELECT email FROM public.admins WHERE role = 'super_admin')
```
- Click **Save**

#### Create Policy 3: Admin Delete
- **Name:** `Admin delete`
- **Target roles:** `authenticated`
- **Operation:** DELETE
- **Expression:** Click "For full customization" and paste:
```sql
auth.jwt() ->> 'email' IN (SELECT email FROM public.admins WHERE role = 'super_admin')
```
- Click **Save**

## ✅ How to Use (After Setup)

1. **Log into Admin Dashboard** (`/admin`)
2. **Go to Pop Messages section**
3. **Create a new Pop Message:**
   - Enter Title
   - Select Content Type: **"Single Image"** or **"Image Carousel"**
   - Under **Image URLs**, click **"Or Upload Images"**
   - Click **"Choose Files"** and select images from your computer
   - Wait for upload to complete (progress bar shows)
   - ✓ Images appear in the uploaded list
4. **Make sure it's Active** ✓
5. **Click Save**
6. **Go to home page** - Pop message appears as a modal on page load!

## 📱 What Appears on Home Page

- **Text messages:** Styled modal with title and message
- **Single Image:** Modal with title and large image
- **Carousel:** Modal with multiple images, Previous/Next buttons

Messages are displayed based on their Display Order (lower numbers appear first).

## ❌ Troubleshooting

**Error: "Storage bucket 'pop_messages' not found"**
- You haven't created the bucket yet, or the bucket name in `admin.html` does not match your Supabase Storage bucket
- Follow Step 1 above, or change `POP_MESSAGES_BUCKET` to the exact bucket name you created

**Error: "Unauthorized"**
- Make sure you're logged in as an admin
- Check RLS policies are correctly set
- Wait 30 seconds and try again (policies may need to sync)

**Images upload but don't appear on home page**
- Make sure Pop Message is set to **Active** ✓
- Refresh the home page (Ctrl+F5 to clear cache)
- Check browser console for errors (F12)

**Upload is slow**
- Normal for first upload (can take 10-15 seconds)
- Subsequent uploads are faster
- Check your internet connection

## 🎯 Summary

1. Create `pop_messages` storage bucket (Public)
2. Add 3 RLS policies
3. Upload images from admin dashboard
4. Pop messages auto-appear on home page entrance!

Done! 🚀
