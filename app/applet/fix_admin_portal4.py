import re

with open('src/components/AdminPortal.tsx', 'r', encoding='utf-8') as f:
    code = f.read()

# Find where AdminStaffModal starts
idx = code.find("<AdminStaffModal")
if idx != -1:
    # Cut off from <AdminStaffModal to the end of the return statement
    # Let's find where the modal block starts
    pass

# Alternatively, let's replace the modal footer section using python string replacement or regex.
# Let's find the tail of AdminPortal.tsx and replace the staff & customer modals correctly.

# Let's inspect what modals are currently at the end of AdminPortal.tsx:
# We want:
# 1. AdminScannerModal
# 2. AdminSingleQrModal (if bulk qr)
# 3. AdminStaffProfileModal
# 4. AdminStaffModal (with onSubmit)
# 5. AdminStaffPasswordModal
# 6. AdminCustomerCrmModal (with onSaveNotes using updateCustomerProfile)
# 7. AdminCustomerPasswordModal (with onResetPassword using resetCustomerPassword / updateCustomerProfile)

modal_block_regex = re.compile(r'\{/\* Staff Modals \*/\}.*', re.DOTALL)

new_modals = """{/* Staff Modals */}
      <AdminStaffProfileModal
        staff={viewingStaffProfile}
        posTransactions={posTransactions || []}
        onClose={() => setViewingStaffProfile(null)}
        isDark={isDark}
        onEdit={(staff) => {
          setViewingStaffProfile(null);
          setEditingStaffMember(staff);
          setStaffForm({
            name: staff.name,
            role: staff.role,
            phone: staff.phone || '',
            email: staff.email || '',
            status: staff.status,
            password: '',
            permissions: [],
            avatar: ''
          });
          setIsStaffModalOpen(true);
        }}
        onResetPassword={(staff) => {
          setResetPasswordStaff(staff);
        }}
        onToggleStatus={(staff) => {
          if (updateStaff) {
             updateStaff({ ...staff, status: staff.status === 'Active' ? 'Inactive' : 'Active' });
          }
        }}
      />

      <AdminStaffModal
        isOpen={isStaffModalOpen}
        onClose={() => setIsStaffModalOpen(false)}
        editingStaff={editingStaffMember}
        staffForm={staffForm}
        setStaffForm={setStaffForm}
        onSubmit={(e) => {
          e.preventDefault();
          if (editingStaffMember && updateStaff) {
             updateStaff({ ...editingStaffMember, ...staffForm });
          } else if (addStaff) {
             addStaff({ ...staffForm, pin: '0000', salesAmount: 0, salesCount: 0 } as any);
          }
          setIsStaffModalOpen(false);
        }}
        isDark={isDark}
      />

      <AdminStaffPasswordModal
        staff={resetPasswordStaff}
        isOpen={!!resetPasswordStaff}
        onClose={() => {
           setResetPasswordStaff(null);
        }}
        onResetPassword={(staffId, newPassword) => {
           if (resetStaffPassword) {
             resetStaffPassword(staffId, newPassword);
           } else if (resetPasswordStaff && updateStaff) {
             updateStaff({ ...resetPasswordStaff, passCode: newPassword } as any);
           }
           alert("Password updated successfully!");
           setResetPasswordStaff(null);
        }}
        isDark={isDark}
      />

      {/* Customer Modals */}
      <AdminCustomerCrmModal
        customer={selectedCustomerForCrm}
        posTransactions={posTransactions || []}
        onClose={() => setSelectedCustomerForCrm(null)}
        isDark={isDark}
        onSaveNotes={(customerId, notes) => {
           if (updateCustomerProfile && selectedCustomerForCrm) {
             updateCustomerProfile({ ...selectedCustomerForCrm, notes } as any);
           }
        }}
      />

      <AdminCustomerPasswordModal
        customer={resetPasswordCustomer}
        isOpen={!!resetPasswordCustomer}
        onClose={() => {
           setResetPasswordCustomer(null);
        }}
        onResetPassword={(userId, newPass) => {
           if (resetCustomerPassword) {
             resetCustomerPassword(userId, newPass);
           } else if (updateCustomerProfile && resetPasswordCustomer) {
             updateCustomerProfile({ ...resetPasswordCustomer, passCode: newPass } as any);
           }
           alert("Password updated successfully!");
           setResetPasswordCustomer(null);
        }}
        isDark={isDark}
      />

    </div>
  );
};

export default AdminPortal;
"""

idx_staff = code.find("{/* Staff Modals */}")
if idx_staff != -1:
    code = code[:idx_staff] + new_modals
else:
    # If not found, append before last div / export
    idx_last = code.rfind("</div")
    if idx_last != -1:
        code = code[:idx_last] + new_modals

with open('src/components/AdminPortal.tsx', 'w', encoding='utf-8') as f:
    f.write(code)

print("Updated AdminPortal.tsx successfully!")
