import re

with open('src/components/AdminPortal.tsx', 'r', encoding='utf-8') as f:
    code = f.read()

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
    idx_last = code.rfind("</div")
    if idx_last != -1:
        code = code[:idx_last] + new_modals

with open('src/components/AdminPortal.tsx', 'w', encoding='utf-8') as f:
    f.write(code)

print("Updated AdminPortal.tsx successfully!")
